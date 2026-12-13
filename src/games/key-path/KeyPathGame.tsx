import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  PanResponder,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
  type ViewStyle,
} from 'react-native';

import { ActionButton } from '../../components/ActionButton';
import { AbandonHeaderButton } from '../../components/AbandonHeaderButton';
import { Header } from '../../components/Header';
import { PillButton } from '../../components/PillButton';
import { Screen } from '../../components/Screen';
import { successFeedback, tapFeedback, warnFeedback } from '../../lib/haptics';
import { useSound } from '../../lib/sound';
import { recordRound } from '../../lib/telemetry';
import { colors, radii } from '../../theme';
import type { GameScreenProps } from '../types';
import { BombIcon, KeyIcon } from './Icons';
import {
  BOMBS_BY_SIZE,
  cellKey,
  createLevel,
  GRID_SIZES,
  isAdjacent,
  KEYS_BY_SIZE,
  MEMORY_MS,
  sameCell,
  type Cell,
  type GridSize,
  type KeyPathLevel,
} from './engine';

type Phase = 'ready' | 'memorize' | 'playing' | 'passed' | 'failed';
type FailReason = 'bomb' | 'missing-keys' | 'abandoned' | null;

const GAP = 2;
const NO_TOUCH_SCROLL =
  Platform.OS === 'web'
    ? ({ touchAction: 'none' } as unknown as ViewStyle)
    : undefined;

export function KeyPathGame({ onExit, campaign, onResult }: GameScreenProps) {
  const { width, height } = useWindowDimensions();
  const { playPress, playWin } = useSound();
  const boardSize = Math.min(width - 40, Math.floor(height * 0.45), 340);

  const [level, setLevel] = useState<KeyPathLevel>(() =>
    createLevel(
      campaign
        ? GRID_SIZES[Math.floor(Math.random() * GRID_SIZES.length)]
        : 4,
    ),
  );
  const [phase, setPhase] = useState<Phase>('ready');
  const [memoryLeft, setMemoryLeft] = useState(MEMORY_MS);
  const [path, setPath] = useState<Cell[]>([]);
  const [collected, setCollected] = useState<Set<string>>(() => new Set());
  const [bombHit, setBombHit] = useState<Cell | null>(null);
  const [failReason, setFailReason] = useState<FailReason>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const noticeTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pathRef = useRef<Cell[]>(path);
  const collectedRef = useRef<Set<string>>(collected);
  const phaseRef = useRef<Phase>(phase);
  const lastPanAtRef = useRef(0);
  const lastPanCellRef = useRef<string | null>(null);
  const roundStartedAtRef = useRef(0);

  pathRef.current = path;
  collectedRef.current = collected;
  phaseRef.current = phase;

  const commitPath = useCallback((next: Cell[]) => {
    pathRef.current = next;
    setPath(next);
  }, []);

  const commitCollected = useCallback((next: Set<string>) => {
    collectedRef.current = next;
    setCollected(next);
  }, []);

  const size = level.size;
  const keySet = useMemo(() => new Set(level.keys.map(cellKey)), [level]);
  const bombSet = useMemo(() => new Set(level.bombs.map(cellKey)), [level]);
  const pathSet = useMemo(() => new Set(path.map(cellKey)), [path]);
  const pathEnd = path[path.length - 1] ?? null;
  const cell = Math.floor((boardSize - GAP * (size + 1)) / size);
  const boardPx = cell * size + GAP * (size + 1);
  const iconSize = Math.min(cell * 0.68, 46);
  const memoryRatio = Math.max(0, Math.min(1, memoryLeft / MEMORY_MS));

  const showNotice = useCallback((text: string) => {
    if (noticeTimer.current) clearTimeout(noticeTimer.current);
    setNotice(text);
    noticeTimer.current = setTimeout(() => {
      setNotice(null);
      noticeTimer.current = null;
    }, 1400);
  }, []);

  useEffect(
    () => () => {
      if (noticeTimer.current) clearTimeout(noticeTimer.current);
    },
    [],
  );

  const newRound = useCallback((nextSize: GridSize) => {
    setLevel(createLevel(nextSize));
    setPhase('ready');
    setMemoryLeft(MEMORY_MS);
    commitPath([]);
    commitCollected(new Set());
    setBombHit(null);
    setFailReason(null);
    setNotice(null);
  }, [commitCollected, commitPath]);

  const startMemory = useCallback(() => {
    playPress();
    roundStartedAtRef.current = Date.now();
    setPhase('memorize');
    setMemoryLeft(MEMORY_MS);
    commitPath([]);
    commitCollected(new Set());
    setBombHit(null);
    setFailReason(null);
    setNotice(null);
  }, [commitCollected, commitPath, playPress]);

  const recordResult = useCallback(
    (outcome: 'passed' | 'failed' | 'abandoned', errors: number) => {
      void recordRound({
        gameId: 'key-path',
        durationMs: roundStartedAtRef.current ? Date.now() - roundStartedAtRef.current : 0,
        outcome,
        score: outcome === 'passed' ? level.keys.length : collectedRef.current.size,
        correct: collectedRef.current.size,
        errors,
        spec: `${level.size}×${level.size} · ${level.keys.length} 把钥匙`,
        mode: campaign ? 'campaign' : 'solo',
      });
    },
    [campaign, level.keys.length, level.size],
  );

  useEffect(() => {
    if (phase !== 'memorize') return;
    const endsAt = Date.now() + MEMORY_MS;
    setMemoryLeft(MEMORY_MS);
    const timer = setInterval(() => {
      const left = Math.max(0, endsAt - Date.now());
      setMemoryLeft(left);
      if (left <= 0) {
        clearInterval(timer);
        commitPath([level.start]);
        setPhase('playing');
        playPress();
      }
    }, 100);
    return () => clearInterval(timer);
  }, [commitPath, level.start, phase, playPress]);

  const undo = useCallback(() => {
    if (phaseRef.current !== 'playing') return;
    const current = pathRef.current;
    if (current.length <= 1) return;
    const removed = current[current.length - 1];
    commitPath(current.slice(0, -1));
    if (keySet.has(cellKey(removed))) {
      const nextCollected = new Set(collectedRef.current);
      nextCollected.delete(cellKey(removed));
      commitCollected(nextCollected);
    }
    tapFeedback();
  }, [commitCollected, commitPath, keySet]);

  const resetPath = useCallback(() => {
    if (phaseRef.current !== 'playing') return;
    commitPath([level.start]);
    commitCollected(new Set());
    setBombHit(null);
    tapFeedback();
  }, [commitCollected, commitPath, level.start]);

  const handleCellPress = useCallback(
    (target: Cell) => {
      if (phaseRef.current !== 'playing') return;
      const currentPath = pathRef.current;
      const currentEnd = currentPath[currentPath.length - 1];
      const currentCollected = collectedRef.current;
      if (!currentEnd) return;
      if (sameCell(target, currentEnd)) return;

      if (
        currentPath.length > 1 &&
        sameCell(target, currentPath[currentPath.length - 2])
      ) {
        undo();
        return;
      }

      const visited = new Set(currentPath.map(cellKey));
      if (visited.has(cellKey(target))) {
        showNotice('这条路径已经走过了');
        return;
      }
      if (!isAdjacent(currentEnd, target)) {
        showNotice('只能连接上下左右相邻的格子');
        return;
      }
      if (bombSet.has(cellKey(target))) {
        setBombHit(target);
        setFailReason('bomb');
        phaseRef.current = 'failed';
        setPhase('failed');
        warnFeedback();
        playPress();
        recordResult('failed', 1);
        if (campaign) onResult?.(false);
        return;
      }
      if (sameCell(target, level.end) && currentCollected.size < level.keys.length) {
        setFailReason('missing-keys');
        phaseRef.current = 'failed';
        setPhase('failed');
        warnFeedback();
        playPress();
        recordResult('failed', 1);
        if (campaign) onResult?.(false);
        return;
      }

      playPress();
      tapFeedback();
      const nextPath = [...currentPath, target];
      commitPath(nextPath);

      if (keySet.has(cellKey(target))) {
        const nextCollected = new Set(currentCollected);
        nextCollected.add(cellKey(target));
        commitCollected(nextCollected);
      }

      if (sameCell(target, level.end)) {
        phaseRef.current = 'passed';
        setPhase('passed');
        successFeedback();
        playWin();
        recordResult('passed', 0);
        if (campaign) onResult?.(true);
      }
    },
    [
      bombSet,
      campaign,
      commitCollected,
      commitPath,
      keySet,
      level.end,
      level.keys.length,
      onResult,
      playPress,
      playWin,
      recordResult,
      showNotice,
      undo,
    ],
  );

  const panPointHandler = useRef<(x: number, y: number) => void>(() => undefined);
  panPointHandler.current = (x: number, y: number) => {
    if (phaseRef.current !== 'playing') return;
    const localX = x - GAP;
    const localY = y - GAP;
    const column = Math.floor(localX / (cell + GAP));
    const row = Math.floor(localY / (cell + GAP));
    if (row < 0 || row >= size || column < 0 || column >= size) return;
    const id = `${row}:${column}`;
    if (lastPanCellRef.current === id) return;
    lastPanCellRef.current = id;
    handleCellPress({ row, col: column });
  };

  const panResponder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => phaseRef.current === 'playing',
      onStartShouldSetPanResponderCapture: () => phaseRef.current === 'playing',
      onMoveShouldSetPanResponder: () => phaseRef.current === 'playing',
      onMoveShouldSetPanResponderCapture: () => phaseRef.current === 'playing',
      onPanResponderGrant: (event) => {
        lastPanAtRef.current = Date.now();
        lastPanCellRef.current = null;
        panPointHandler.current(event.nativeEvent.locationX, event.nativeEvent.locationY);
      },
      onPanResponderMove: (event) => {
        lastPanAtRef.current = Date.now();
        panPointHandler.current(event.nativeEvent.locationX, event.nativeEvent.locationY);
      },
      onPanResponderRelease: () => {
        lastPanCellRef.current = null;
      },
      onPanResponderTerminate: () => {
        lastPanCellRef.current = null;
      },
    }),
  ).current;

  const abandonGame = useCallback(() => {
    if (phaseRef.current !== 'memorize' && phaseRef.current !== 'playing') {
      return;
    }
    setFailReason('abandoned');
    phaseRef.current = 'failed';
    setPhase('failed');
    recordResult('abandoned', 0);
    if (campaign) onResult?.(false);
  }, [campaign, onResult, recordResult]);

  const revealKeys =
    phase === 'memorize' || phase === 'passed' || phase === 'failed';
  const revealBombs = phase !== 'ready';

  return (
    <Screen>
      <Header
        title="寻钥之路"
        onBack={onExit}
        right={
          phase === 'memorize' || phase === 'playing' ? (
            <AbandonHeaderButton onPress={abandonGame} />
          ) : campaign || phase !== 'ready' ? undefined : (
            <Pressable
              onPress={() => newRound(size)}
              accessibilityRole="button"
              accessibilityLabel="换一局"
              hitSlop={8}
            >
              <Text style={styles.headerAction}>换一局</Text>
            </Pressable>
          )
        }
      />

      <View style={styles.body}>
        <View style={styles.hud}>
          <View>
            <Text style={styles.hudLabel}>
              {phase === 'passed' || phase === 'failed'
                ? '结果'
                : phase === 'memorize'
                  ? '记忆'
                  : '钥匙'}
            </Text>
            <Text style={styles.hudValue}>
              {phase === 'passed'
                ? '通过'
                : phase === 'failed'
                  ? '失败'
                  : phase === 'memorize'
                    ? `${Math.ceil(memoryLeft / 1000)}s`
                    : phase === 'ready'
                      ? `${level.keys.length} 把`
                      : `${collected.size}/${level.keys.length}`}
            </Text>
          </View>
          <View style={styles.hudRight}>
            <Text style={styles.hudLabel}>尺寸</Text>
            <Text style={styles.sizeValue}>
              {size} × {size}
            </Text>
          </View>
        </View>

        {!campaign && phase === 'ready' ? (
          <View style={styles.sizeRow}>
            {GRID_SIZES.map((option) => (
              <PillButton
                key={option}
                label={`${option}×${option}`}
                active={option === size}
                onPress={() => {
                  if (option !== size) newRound(option);
                }}
                accessibilityLabel={`选择 ${option} 乘 ${option} 棋盘`}
              />
            ))}
          </View>
        ) : null}

        {phase === 'memorize' ? (
          <View style={styles.memoryTrack}>
            <View
              style={[
                styles.memoryFill,
                {
                  width: `${Math.round(memoryRatio * 100)}%` as `${number}%`,
                },
              ]}
            />
          </View>
        ) : null}

        <View style={styles.boardArea}>
          <View
            {...panResponder.panHandlers}
            style={[
              styles.board,
              NO_TOUCH_SCROLL,
              {
                width: boardPx,
                height: boardPx,
                padding: GAP,
                gap: GAP,
              },
            ]}
          >
            {Array.from({ length: size }, (_, row) => (
              <View key={row} style={[styles.boardRow, { gap: GAP }]}>
                {Array.from({ length: size }, (_, col) => {
                  const current = { row, col };
                  const id = cellKey(current);
                  const isStart = sameCell(current, level.start);
                  const isEnd = sameCell(current, level.end);
                  const isKey = keySet.has(id);
                  const isBomb = bombSet.has(id);
                  const isBombHit = bombHit !== null && sameCell(current, bombHit);
                  const inPath = pathSet.has(id);
                  const isPathEnd = pathEnd !== null && sameCell(current, pathEnd);
                  const keyVisible = isKey && revealKeys;
                  const bombVisible = isBomb && revealBombs;

                  return (
                    <Pressable
                      key={col}
                      onPress={() => {
                        if (Date.now() - lastPanAtRef.current < 350) return;
                        handleCellPress(current);
                      }}
                      accessibilityRole="button"
                      accessibilityLabel={`第 ${row + 1} 行第 ${col + 1} 列，${
                        isStart
                          ? '起点'
                          : isEnd
                            ? '终点'
                            : bombVisible
                              ? '炸弹'
                              : keyVisible
                                ? '钥匙'
                                : inPath
                                  ? '路径'
                                  : '空'
                      }`}
                      style={({ pressed }) => [
                        styles.cell,
                        { width: cell, height: cell },
                        isStart && styles.startCell,
                        isEnd && styles.endCell,
                        keyVisible && styles.keyCell,
                        bombVisible && styles.bombCell,
                        inPath && !isStart && !isEnd && styles.pathCell,
                        isPathEnd && styles.pathEndCell,
                        isBombHit && styles.bombHitCell,
                        pressed && phase === 'playing' && styles.cellPressed,
                      ]}
                    >
                      {isStart ? (
                        <Text style={[styles.cellMark, styles.startMark]}>起</Text>
                      ) : isEnd ? (
                        <Text style={[styles.cellMark, styles.endMark]}>终</Text>
                      ) : bombVisible ? (
                        <BombIcon size={iconSize} />
                      ) : keyVisible ? (
                        <KeyIcon size={iconSize} />
                      ) : inPath ? (
                        <View style={styles.pathDot} />
                      ) : null}
                    </Pressable>
                  );
                })}
              </View>
            ))}
          </View>
        </View>

        {phase === 'ready' ? (
          <View style={styles.readyFooter}>
            <Text style={styles.hint}>
              开始后有 5 秒记住所有钥匙和炸弹的位置。
            </Text>
            <ActionButton label="开始记忆" onPress={startMemory} />
          </View>
        ) : null}

        {phase === 'memorize' ? (
          <Text style={styles.hint}>记住钥匙和炸弹，稍后钥匙会消失。</Text>
        ) : null}

        {phase === 'playing' ? (
          <>
            <Text style={styles.hint}>
              {collected.size >= level.keys.length
                ? '钥匙集齐了，去终点。'
                : '从起点按住沿相邻格滑动，收集全部钥匙后到终点；也可逐格点击。'}
            </Text>
            <View style={styles.playTools}>
              <PillButton label="撤销" onPress={undo} />
              <PillButton label="重置路径" onPress={resetPath} />
            </View>
          </>
        ) : null}

        {phase === 'passed' || phase === 'failed' ? (
          <View style={styles.resultCard}>
            <Text style={styles.resultTitle}>
              {phase === 'passed'
                ? '通关了。'
                : failReason === 'abandoned'
                  ? '已放弃。'
                  : failReason === 'missing-keys'
                    ? '没集齐钥匙。'
                    : '踩到炸弹了。'}
            </Text>
            <Text style={styles.resultText}>
              {phase === 'passed'
                ? `收集了全部 ${level.keys.length} 把钥匙，并安全到达终点。`
                : failReason === 'abandoned'
                  ? '这一局已放弃。答案中已经标出所有钥匙的位置。'
                  : failReason === 'missing-keys'
                    ? '这一局失败。答案中已经标出所有钥匙的位置。'
                    : '这一局结束。再试一次，记住炸弹的位置。'}
            </Text>
            {!campaign ? (
              <View style={styles.resultActions}>
                <ActionButton label="再来一局" onPress={() => newRound(size)} />
                <ActionButton label="回到首页" variant="ghost" onPress={onExit} />
              </View>
            ) : null}
          </View>
        ) : null}

        {notice ? (
          <View style={styles.notice}>
            <Text style={styles.noticeText}>{notice}</Text>
          </View>
        ) : null}

        <Text style={styles.footerText}>
          {size}×{size} · {KEYS_BY_SIZE[size]} 把钥匙 · {BOMBS_BY_SIZE[size]} 颗炸弹
        </Text>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  body: {
    flex: 1,
    paddingHorizontal: 20,
  },
  headerAction: {
    fontSize: 12,
    letterSpacing: 1,
    color: colors.inkSoft,
  },
  hud: {
    marginTop: 4,
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
  },
  hudRight: {
    alignItems: 'flex-end',
  },
  hudLabel: {
    fontSize: 9.5,
    letterSpacing: 1.6,
    color: colors.inkMuted,
  },
  hudValue: {
    marginTop: 3,
    fontSize: 22,
    lineHeight: 26,
    fontWeight: '500',
    color: colors.ink,
    fontVariant: ['tabular-nums'],
  },
  sizeValue: {
    marginTop: 3,
    fontSize: 14,
    fontWeight: '500',
    letterSpacing: 1,
    color: colors.inkSoft,
  },
  sizeRow: {
    marginTop: 8,
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 8,
  },
  memoryTrack: {
    marginTop: 10,
    height: 4,
    borderRadius: 999,
    backgroundColor: 'rgba(45, 42, 37, 0.09)',
    overflow: 'hidden',
  },
  memoryFill: {
    height: '100%',
    borderRadius: 999,
    backgroundColor: colors.coral,
  },
  boardArea: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 14,
  },
  board: {
    backgroundColor: colors.lineStrong,
    borderWidth: 1,
    borderColor: colors.lineStrong,
  },
  boardRow: {
    flex: 1,
    flexDirection: 'row',
  },
  cell: {
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surface,
  },
  startCell: {
    backgroundColor: colors.sage,
  },
  endCell: {
    backgroundColor: colors.ink,
  },
  keyCell: {
    backgroundColor: '#F7E7B8',
  },
  bombCell: {
    backgroundColor: colors.coralTint,
  },
  bombHitCell: {
    backgroundColor: '#F3B9AB',
    borderWidth: 2,
    borderColor: '#B8432F',
  },
  pathCell: {
    backgroundColor: colors.sageTint,
  },
  pathEndCell: {
    borderWidth: 2,
    borderColor: colors.sage,
  },
  cellPressed: {
    opacity: 0.7,
  },
  cellMark: {
    fontSize: 13,
    fontWeight: '700',
  },
  startMark: {
    color: colors.white,
  },
  endMark: {
    color: colors.bg,
  },
  pathDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: colors.sage,
  },
  readyFooter: {
    alignItems: 'center',
    gap: 10,
  },
  hint: {
    textAlign: 'center',
    fontSize: 10.5,
    lineHeight: 17,
    letterSpacing: 0.4,
    color: colors.inkMuted,
  },
  playTools: {
    marginTop: 8,
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 8,
  },
  resultCard: {
    marginTop: 2,
    borderRadius: radii.lg,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.surface,
    paddingVertical: 16,
    paddingHorizontal: 18,
    alignItems: 'center',
  },
  resultTitle: {
    fontSize: 21,
    fontWeight: '600',
    letterSpacing: 1,
    color: colors.ink,
  },
  resultText: {
    marginTop: 6,
    textAlign: 'center',
    fontSize: 11.5,
    lineHeight: 18,
    color: colors.inkSoft,
  },
  resultActions: {
    marginTop: 14,
    flexDirection: 'row',
    gap: 10,
  },
  notice: {
    position: 'absolute',
    alignSelf: 'center',
    bottom: 46,
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: radii.pill,
    backgroundColor: colors.ink,
  },
  noticeText: {
    fontSize: 10.5,
    letterSpacing: 0.4,
    color: colors.bg,
  },
  footerText: {
    marginTop: 6,
    marginBottom: 6,
    textAlign: 'center',
    fontSize: 9.5,
    letterSpacing: 0.5,
    color: colors.inkMuted,
  },
});
