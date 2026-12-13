import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Alert,
  Animated,
  AppState,
  Image,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import * as ImageManipulator from 'expo-image-manipulator';
import * as ImagePicker from 'expo-image-picker';

import { ActionButton } from '../../components/ActionButton';
import { AbandonHeaderButton } from '../../components/AbandonHeaderButton';
import { Header } from '../../components/Header';
import { PillButton } from '../../components/PillButton';
import { Screen } from '../../components/Screen';
import { formatDuration } from '../../lib/format';
import { successFeedback, tapFeedback } from '../../lib/haptics';
import { recordRound } from '../../lib/telemetry';
import {
  loadGameThemeId,
  loadPuzzleRecord,
  savePuzzleRecord,
} from '../../lib/recordStore';
import {
  isBetterPuzzleTime,
  mergePuzzleRecord,
  type PuzzleRecord,
} from '../../lib/records';
import { useSound } from '../../lib/sound';
import { colors, radii } from '../../theme';
import type { GameScreenProps } from '../types';
import {
  canMove,
  getBlankIndex,
  isSolved,
  moveTile,
  PUZZLE_SIZES,
  shuffleBoard,
} from './engine';
import {
  normalizePuzzleThemeId,
  puzzleThemeById,
  type PuzzleTheme,
  type PuzzleThemeId,
} from './themes';

type PuzzleMode = 'number' | 'image';

interface PuzzleTileProps {
  value: number;
  index: number;
  cell: number;
  boardSize: number;
  size: number;
  mode: PuzzleMode;
  theme: PuzzleTheme;
  customImageUri: string | null;
  showNumber: boolean;
  disabled: boolean;
  onPress: (index: number) => void;
}

/**
 * 单块拼图。用 Animated.ValueXY 的位移来表现滑动，
 * 所以移动时能看到拼图块真正「滑」过去，而不是瞬间换位。
 * 图片模式直接裁切整张图，不额外生成切片文件；数字模式则只显示数字。
 */
function PuzzleTile({
  value,
  index,
  cell,
  boardSize,
  size,
  mode,
  theme,
  customImageUri,
  showNumber,
  disabled,
  onPress,
}: PuzzleTileProps) {
  const row = Math.floor(index / size);
  const col = index % size;
  const target = { x: col * cell, y: row * cell };
  const motion = useRef(new Animated.ValueXY({ x: target.x, y: target.y })).current;
  const imageCell = value - 1;
  const imageRow = Math.floor(imageCell / size);
  const imageCol = imageCell % size;

  useEffect(() => {
    Animated.spring(motion, {
      toValue: target,
      friction: 12,
      tension: 95,
      useNativeDriver: true,
    }).start();
    // target 每次换位后都是新对象，x / y 足以表达变化。
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [motion, target.x, target.y]);

  return (
    <Animated.View
      style={[
        styles.tile,
        {
          width: cell,
          height: cell,
          transform: [{ translateX: motion.x }, { translateY: motion.y }],
        },
      ]}
    >
      <Pressable
        onPress={() => onPress(index)}
        disabled={disabled}
        accessibilityRole="button"
        accessibilityLabel={`拼图块 ${value}`}
        style={({ pressed }) => [
          styles.tilePressable,
          {
            width: cell,
            height: cell,
            backgroundColor: mode === 'number' ? theme.tile : 'transparent',
            borderWidth: mode === 'number' ? 1 : 0,
            borderColor: mode === 'number' ? theme.line : 'transparent',
          },
          pressed && !disabled && styles.tilePressed,
        ]}
      >
        {mode === 'image' && customImageUri ? (
          <Image
            source={{ uri: customImageUri }}
            style={[
              styles.customTileImage,
              {
                width: boardSize,
                height: boardSize,
                left: -imageCol * cell,
                top: -imageRow * cell,
              },
            ]}
          />
        ) : null}

        {mode === 'number' ? (
          <View style={styles.numberTileCenter} pointerEvents="none">
            <Text
              style={[
                styles.numberTileText,
                { fontSize: Math.max(18, cell * 0.34), color: theme.text },
              ]}
            >
              {value}
            </Text>
          </View>
        ) : showNumber ? (
          <View style={styles.tileNumber}>
            <Text style={styles.tileNumberText}>{value}</Text>
          </View>
        ) : null}
      </Pressable>
    </Animated.View>
  );
}

interface WinOverlayProps {
  elapsed: number;
  moves: number;
  best: PuzzleRecord | null;
  isNewRecord: boolean;
  campaign?: boolean;
  abandoned?: boolean;
  onReplay: () => void;
  onExit: () => void;
}

function WinOverlay({
  elapsed,
  moves,
  best,
  isNewRecord,
  campaign,
  abandoned,
  onReplay,
  onExit,
}: WinOverlayProps) {
  const anim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.spring(anim, {
      toValue: 1,
      friction: 9,
      tension: 70,
      useNativeDriver: true,
    }).start();
  }, [anim]);

  return (
    <Animated.View style={[styles.winOverlay, { opacity: anim }]}>
      <Animated.View
        style={[
          styles.winCard,
          {
            transform: [
              {
                translateY: anim.interpolate({ inputRange: [0, 1], outputRange: [16, 0] }),
              },
              {
                scale: anim.interpolate({ inputRange: [0, 1], outputRange: [0.94, 1] }),
              },
            ],
          },
        ]}
      >
        <View style={styles.winCheck}>
          <Text style={styles.winCheckText}>{abandoned ? '—' : '✓'}</Text>
        </View>
        {isNewRecord && !abandoned ? (
          <View style={styles.newRecordPill}>
            <Text style={styles.newRecordText}>新纪录</Text>
          </View>
        ) : null}
        <Text style={styles.winTitle}>{abandoned ? '已放弃。' : '拼好了'}</Text>
        <Text style={styles.winStats}>
          用时 {formatDuration(elapsed)} · {moves} 步
        </Text>
        {!abandoned && best ? (
          <Text style={styles.winBest}>
            {isNewRecord
              ? '目前最快的一次'
              : `最快 ${formatDuration(best.bestTimeMs)} · ${best.bestMoves} 步`}
          </Text>
        ) : null}
        {!campaign ? (
          <View style={styles.winActions}>
            <ActionButton label="再来一局" onPress={onReplay} />
            <ActionButton label="回到首页" variant="ghost" onPress={onExit} />
          </View>
        ) : null}
      </Animated.View>
    </Animated.View>
  );
}

export function SlidingPuzzleGame({ onExit, campaign, onResult }: GameScreenProps) {
  const { width, height } = useWindowDimensions();
  const { playTap, playWin } = useSound();

  const maxBoard = Math.min(width - 40, 380, height * 0.43);
  const [size, setSize] = useState<number>(() =>
    campaign
      ? PUZZLE_SIZES[Math.floor(Math.random() * PUZZLE_SIZES.length)]
      : 4,
  );
  const cell = Math.max(54, Math.floor(maxBoard / size));
  const boardSize = cell * size;

  const [mode, setMode] = useState<PuzzleMode>('number');
  const [themeId, setThemeId] = useState<PuzzleThemeId>('ivory');
  const theme = puzzleThemeById(themeId);
  const [customUri, setCustomUri] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [board, setBoard] = useState<number[]>(() => shuffleBoard(size));
  const boardRef = useRef(board);
  const [round, setRound] = useState(0);
  const [moves, setMoves] = useState(0);
  const [hasStarted, setHasStarted] = useState(false);
  const [abandoned, setAbandoned] = useState(false);
  const [won, setWon] = useState(false);
  const [preview, setPreview] = useState(false);
  const [showNumbers, setShowNumbers] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const [running, setRunning] = useState(false);
  const [bestRecord, setBestRecord] = useState<PuzzleRecord | null>(null);
  const [newRecord, setNewRecord] = useState(false);
  const startTime = useRef<number | null>(null);
  const pausedAt = useRef<number | null>(null);
  const bestRecordRef = useRef<PuzzleRecord | null>(null);

  const activeRecordId = `${mode}-${size}`;
  const activeBoard = mode === 'number' || customUri !== null;

  const blankIndex = getBlankIndex(board);
  const blankRow = Math.floor(blankIndex / size);
  const blankCol = blankIndex % size;
  const blankLeft = blankCol * cell;
  const blankTop = blankRow * cell;

  useEffect(() => {
    let active = true;
    bestRecordRef.current = null;
    setBestRecord(null);
    loadPuzzleRecord(activeRecordId).then((record) => {
      if (!active) return;
      bestRecordRef.current = record;
      setBestRecord(record);
    });
    return () => {
      active = false;
    };
  }, [activeRecordId]);

  useEffect(() => {
    let active = true;
    loadGameThemeId().then((value) => {
      if (active && value) setThemeId(normalizePuzzleThemeId(value));
    });
    return () => {
      active = false;
    };
  }, []);

  const startRound = useCallback(
    (nextSize: number, nextMode: PuzzleMode, nextUri: string | null) => {
      const safeSize = PUZZLE_SIZES.includes(nextSize as (typeof PUZZLE_SIZES)[number])
        ? nextSize
        : 4;
      setSize(safeSize);
      setMode(nextMode);
      setCustomUri(nextUri);
      const nextBoard = shuffleBoard(safeSize);
      boardRef.current = nextBoard;
      setBoard(nextBoard);
      setRound((value) => value + 1);
      setMoves(0);
      setHasStarted(false);
      setAbandoned(false);
      setWon(false);
      setNewRecord(false);
      setPreview(false);
      setElapsed(0);
      setRunning(false);
      startTime.current = null;
      pausedAt.current = null;
    },
    [],
  );

  const pickCustomImage = useCallback(async () => {
    if (uploading) return;

    try {
      if (Platform.OS !== 'web') {
        const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
        if (!permission.granted) {
          Alert.alert('需要相册权限', '允许访问相册后，才能选择自己的拼图图片。');
          return;
        }
      }

      setUploading(true);
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsEditing: false,
        quality: 1,
      });

      if (result.canceled || !result.assets?.length) return;
      const asset = result.assets[0];
      if (!asset?.uri) return;

      let uri = asset.uri;
      const imageWidth = asset.width ?? 0;
      const imageHeight = asset.height ?? 0;

      if (imageWidth > 0 && imageHeight > 0) {
        const side = Math.min(imageWidth, imageHeight);
        try {
          // 居中裁成正方形并缩到 1024，保证任意阶数切块不变形。
          const manipulated = await ImageManipulator.manipulateAsync(
            uri,
            [
              {
                crop: {
                  originX: Math.floor((imageWidth - side) / 2),
                  originY: Math.floor((imageHeight - side) / 2),
                  width: side,
                  height: side,
                },
              },
              { resize: { width: 1024, height: 1024 } },
            ],
            { compress: 0.9, format: ImageManipulator.SaveFormat.JPEG },
          );
          uri = manipulated.uri;
        } catch {
          // 个别平台处理失败时退回原图，至少还能玩。
        }
      }

      startRound(size, 'image', uri);
    } catch {
      Alert.alert('图片读取失败', '换一张图片再试试。');
    } finally {
      setUploading(false);
    }
  }, [size, startRound, uploading]);

  const restart = useCallback(() => {
    if (mode === 'image' && !customUri) {
      void pickCustomImage();
      return;
    }
    startRound(size, mode, customUri);
  }, [customUri, mode, pickCustomImage, size, startRound]);

  useEffect(() => {
    if (!running || won) return;
    const timer = setInterval(() => {
      if (startTime.current !== null) {
        setElapsed(Date.now() - startTime.current);
      }
    }, 500);
    return () => clearInterval(timer);
  }, [running, won]);

  // App 切到后台时暂停计时，回来时把暂停时长从计时中扣掉。
  useEffect(() => {
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') {
        if (pausedAt.current !== null && running && startTime.current !== null) {
          startTime.current += Date.now() - pausedAt.current;
          setElapsed(Date.now() - startTime.current);
        }
        pausedAt.current = null;
        return;
      }
      if (running) {
        pausedAt.current = Date.now();
      }
    });
    return () => subscription.remove();
  }, [running]);

  const handleTilePress = useCallback(
    (index: number) => {
      if (!activeBoard || won || preview) return;
      const current = boardRef.current;
      if (!canMove(current, index, size)) return;

      const next = moveTile(current, index, size);
      if (!next) return;

      if (!hasStarted) setHasStarted(true);
      if (startTime.current === null) {
        startTime.current = Date.now();
        setRunning(true);
      }

      tapFeedback();
      playTap();
      boardRef.current = next;
      setBoard(next);
      const nextMoves = moves + 1;
      setMoves(nextMoves);

      if (isSolved(next, size)) {
        const finalElapsed = Date.now() - (startTime.current ?? Date.now());
        const previousRecord = bestRecordRef.current;
        const nextRecord = mergePuzzleRecord(previousRecord, finalElapsed, nextMoves);
        const freshRecord = isBetterPuzzleTime(previousRecord, finalElapsed);

        bestRecordRef.current = nextRecord;
        setBestRecord(nextRecord);
        setNewRecord(freshRecord);
        void savePuzzleRecord(activeRecordId, nextRecord);

        setElapsed(finalElapsed);
        setRunning(false);
        setWon(true);
        successFeedback();
        playWin();
        void recordRound({
          gameId: 'sliding-puzzle',
          durationMs: finalElapsed,
          outcome: 'passed',
          score: finalElapsed,
          correct: nextMoves,
          spec: `${size}×${size} · ${mode === 'image' ? '图片' : '数字'}`,
          mode: campaign ? 'campaign' : 'solo',
        });
        if (campaign) onResult?.(true);
      }
    },
    [activeBoard, activeRecordId, campaign, hasStarted, moves, onResult, playTap, playWin, preview, size, won],
  );

  return (
    <Screen>
      <Header
        title="华容道拼图"
        onBack={onExit}
        right={
          hasStarted && !won && !abandoned ? (
            <AbandonHeaderButton
              onPress={() => {
                setRunning(false);
                setAbandoned(true);
                void recordRound({
                  gameId: 'sliding-puzzle',
                  durationMs: elapsed,
                  outcome: 'abandoned',
                  correct: moves,
                  spec: `${size}×${size} · ${mode === 'image' ? '图片' : '数字'}`,
                  mode: campaign ? 'campaign' : 'solo',
                });
                if (campaign) onResult?.(false);
              }}
            />
          ) : campaign || hasStarted ? undefined : (
            <Pressable
              onPress={restart}
              accessibilityRole="button"
              accessibilityLabel="重新打乱拼图"
              hitSlop={8}
              style={({ pressed }) => pressed && styles.resetPressed}
            >
              <Text style={styles.resetText}>重开</Text>
            </Pressable>
          )
        }
      />

      <View style={styles.body}>
        <View style={styles.metaRow}>
          <View style={styles.metaLeft}>
            <Text style={styles.metaText}>
              步数 <Text style={styles.metaValue}>{moves}</Text>
            </Text>
            <View style={styles.metaDot} />
            <Text style={styles.metaText}>
              用时 <Text style={styles.metaValue}>{formatDuration(elapsed)}</Text>
            </Text>
          </View>
          {mode === 'image' && customUri ? (
            <View style={styles.tools}>
              <PillButton label="预览" active={preview} onPress={() => setPreview((value) => !value)} />
              <PillButton
                label="显示数字"
                active={showNumbers}
                onPress={() => setShowNumbers((value) => !value)}
              />
            </View>
          ) : null}
        </View>

        <View style={styles.boardArea}>
          {mode === 'image' && !customUri ? (
            <View style={[styles.imagePlaceholder, { width: boardSize, height: boardSize }]}>
              <Text style={styles.placeholderTitle}>图片模式</Text>
              <Text style={styles.placeholderText}>
                选择一张照片，裁成 {size} × {size} 的拼图
              </Text>
              <Pressable
                onPress={pickCustomImage}
                disabled={uploading}
                accessibilityRole="button"
                accessibilityLabel="从相册选择拼图图片"
                style={({ pressed }) => [styles.uploadButton, pressed && styles.uploadPressed]}
              >
                <Text style={styles.uploadButtonText}>
                  {uploading ? '读取中…' : '选择图片'}
                </Text>
              </Pressable>
            </View>
          ) : (
            <View style={[styles.boardFrame, { width: boardSize, height: boardSize }]}>
              <View
                style={[
                  styles.board,
                  { width: boardSize, height: boardSize, backgroundColor: theme.board },
                ]}
                accessibilityLabel={`${size} 乘 ${size} 拼图棋盘`}
              >
                <View
                  style={[
                    styles.blankSlot,
                    {
                      left: blankLeft,
                      top: blankTop,
                      width: cell,
                      height: cell,
                      borderColor: theme.line,
                      backgroundColor: theme.blank,
                    },
                  ]}
                />
                {Array.from({ length: size * size - 1 }, (_, item) => item + 1).map((value) => {
                  const index = board.indexOf(value);
                  return (
                    <PuzzleTile
                      key={`${round}-${value}`}
                      value={value}
                      index={index}
                      cell={cell}
                      boardSize={boardSize}
                      size={size}
                      mode={mode}
                      theme={theme}
                      customImageUri={customUri}
                      showNumber={showNumbers}
                      disabled={won || preview}
                      onPress={handleTilePress}
                    />
                  );
                })}

                {mode === 'image' && preview && !won ? (
                  <View style={styles.previewOverlay} pointerEvents="none">
                    <Image
                      source={{ uri: customUri ?? '' }}
                      style={{ width: boardSize, height: boardSize }}
                    />
                  </View>
                ) : null}

                {won || abandoned ? (
                  <WinOverlay
                    elapsed={elapsed}
                    moves={moves}
                    best={bestRecord}
                    isNewRecord={newRecord}
                    campaign={campaign}
                    abandoned={abandoned}
                    onReplay={() => startRound(size, mode, customUri)}
                    onExit={onExit}
                  />
                ) : null}
              </View>
            </View>
          )}
        </View>

        {!campaign && !hasStarted ? (
          <>
            <View style={styles.modeRow}>
              <PillButton
                label="数字模式"
                active={mode === 'number'}
                onPress={() => {
                  if (mode !== 'number') startRound(size, 'number', customUri);
                }}
              />
              <PillButton
                label="图片模式"
                active={mode === 'image'}
                onPress={() => {
                  if (mode === 'image') return;
                  if (customUri) startRound(size, 'image', customUri);
                  else {
                    setMode('image');
                    setPreview(false);
                    setWon(false);
                    setMoves(0);
                    setElapsed(0);
                    setRunning(false);
                    startTime.current = null;
                  }
                }}
              />
            </View>

            <View style={styles.sizeRow}>
              {PUZZLE_SIZES.map((option) => (
                <PillButton
                  key={option}
                  label={`${option}×${option}`}
                  active={option === size}
                  onPress={() => {
                    if (option === size) return;
                    startRound(option, mode, customUri);
                  }}
                />
              ))}
            </View>
          </>
        ) : null}

        <View style={styles.footerRow}>
          <Text style={styles.tip}>
            {mode === 'number'
              ? '点击空格旁的方块，把数字按顺序排好。'
              : '点击空格旁的方块，把图片拼完整。'}
          </Text>
          <View style={styles.footerRight}>
            {mode === 'image' && customUri ? (
              <Pressable
                onPress={pickCustomImage}
                disabled={uploading}
                accessibilityRole="button"
                accessibilityLabel="更换拼图图片"
                hitSlop={6}
                style={({ pressed }) => pressed && styles.replacePressed}
              >
                <Text style={styles.replaceText}>
                  {uploading ? '读取中…' : '更换图片'}
                </Text>
              </Pressable>
            ) : null}
            <Text style={styles.bestText}>
              {bestRecord ? `最佳 ${formatDuration(bestRecord.bestTimeMs)}` : '首次挑战'}
            </Text>
          </View>
        </View>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  body: {
    flex: 1,
    paddingHorizontal: 20,
  },
  metaRow: {
    marginTop: 4,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  metaLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  metaText: {
    fontSize: 11.5,
    letterSpacing: 0.6,
    color: colors.inkMuted,
  },
  metaValue: {
    fontSize: 12.5,
    fontWeight: '600',
    color: colors.inkSoft,
    letterSpacing: 0.5,
  },
  metaDot: {
    width: 3,
    height: 3,
    borderRadius: 1.5,
    backgroundColor: 'rgba(45, 42, 37, 0.22)',
  },
  tools: {
    flexDirection: 'row',
    gap: 8,
  },
  boardArea: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  boardFrame: {
    borderRadius: 0,
    shadowColor: '#8A7860',
    shadowOffset: { width: 0, height: 14 },
    shadowOpacity: 0.1,
    shadowRadius: 24,
    elevation: 4,
  },
  board: {
    borderRadius: 0,
    backgroundColor: colors.bgSoft,
    overflow: 'hidden',
  },
  tile: {
    position: 'absolute',
    left: 0,
    top: 0,
    overflow: 'hidden',
  },
  tilePressable: {
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  tilePressed: {
    opacity: 0.88,
  },
  customTileImage: {
    position: 'absolute',
  },
  numberTileCenter: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: 0,
    bottom: 0,
    alignItems: 'center',
    justifyContent: 'center',
  },
  numberTileText: {
    fontWeight: '600',
    color: colors.ink,
    fontVariant: ['tabular-nums'],
  },
  tileNumber: {
    position: 'absolute',
    left: 5,
    top: 5,
    minWidth: 18,
    paddingHorizontal: 4,
    paddingVertical: 1,
    borderRadius: 6,
    backgroundColor: 'rgba(45, 42, 37, 0.5)',
    alignItems: 'center',
  },
  tileNumberText: {
    fontSize: 10,
    fontWeight: '600',
    color: colors.bg,
  },
  blankSlot: {
    position: 'absolute',
    borderRadius: 0,
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderColor: 'rgba(45, 42, 37, 0.2)',
    backgroundColor: 'rgba(45, 42, 37, 0.035)',
  },
  previewOverlay: {
    position: 'absolute',
    left: 0,
    top: 0,
    borderRadius: 0,
    overflow: 'hidden',
    backgroundColor: colors.bg,
  },
  imagePlaceholder: {
    borderRadius: 0,
    borderWidth: 1.2,
    borderStyle: 'dashed',
    borderColor: 'rgba(45, 42, 37, 0.2)',
    backgroundColor: 'rgba(255, 253, 249, 0.55)',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 24,
  },
  placeholderTitle: {
    fontSize: 22,
    fontWeight: '500',
    letterSpacing: 1,
    color: colors.inkSoft,
  },
  placeholderText: {
    marginTop: 8,
    fontSize: 11.5,
    lineHeight: 18,
    textAlign: 'center',
    color: colors.inkMuted,
  },
  uploadButton: {
    marginTop: 20,
    height: 40,
    paddingHorizontal: 22,
    borderRadius: radii.pill,
    backgroundColor: colors.ink,
    alignItems: 'center',
    justifyContent: 'center',
  },
  uploadPressed: {
    opacity: 0.75,
  },
  uploadButtonText: {
    fontSize: 12.5,
    letterSpacing: 0.8,
    color: colors.bg,
  },
  modeRow: {
    marginTop: 6,
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 8,
  },
  sizeRow: {
    marginTop: 8,
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 8,
  },
  footerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 12,
    marginBottom: 8,
    paddingHorizontal: 2,
    gap: 12,
  },
  footerRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  tip: {
    flexShrink: 1,
    fontSize: 10.5,
    letterSpacing: 0.6,
    color: colors.inkMuted,
  },
  replaceText: {
    fontSize: 10.5,
    letterSpacing: 0.6,
    color: colors.inkSoft,
    textDecorationLine: 'underline',
  },
  replacePressed: {
    opacity: 0.55,
  },
  bestText: {
    fontSize: 10.5,
    letterSpacing: 0.8,
    color: colors.inkSoft,
  },
  winOverlay: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: 0,
    bottom: 0,
    backgroundColor: colors.overlay,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 16,
  },
  winCard: {
    width: '92%',
    maxWidth: 320,
    paddingVertical: 20,
    paddingHorizontal: 18,
    borderRadius: 24,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.line,
    alignItems: 'center',
    shadowColor: '#8A7860',
    shadowOffset: { width: 0, height: 12 },
    shadowOpacity: 0.12,
    shadowRadius: 24,
    elevation: 6,
  },
  winCheck: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: colors.sageTint,
    alignItems: 'center',
    justifyContent: 'center',
  },
  winCheckText: {
    fontSize: 20,
    lineHeight: 24,
    color: colors.sage,
  },
  newRecordPill: {
    marginTop: 10,
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: radii.pill,
    backgroundColor: colors.coralTint,
  },
  newRecordText: {
    fontSize: 9.5,
    fontWeight: '600',
    letterSpacing: 1.5,
    color: colors.coral,
  },
  winTitle: {
    marginTop: 10,
    fontSize: 23,
    fontWeight: '600',
    letterSpacing: 2,
    color: colors.ink,
  },
  winStats: {
    marginTop: 8,
    fontSize: 12,
    letterSpacing: 0.8,
    color: colors.inkSoft,
  },
  winBest: {
    marginTop: 6,
    fontSize: 10.5,
    letterSpacing: 0.6,
    color: colors.inkMuted,
  },
  winActions: {
    marginTop: 18,
    flexDirection: 'row',
    gap: 10,
  },
  resetText: {
    fontSize: 12,
    letterSpacing: 1,
    color: colors.inkSoft,
  },
  resetPressed: {
    opacity: 0.6,
  },
});
