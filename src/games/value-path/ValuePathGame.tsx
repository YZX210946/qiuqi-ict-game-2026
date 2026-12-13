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
import {
  cellKey,
  createLevel,
  GRID_SIZES,
  isAdjacent,
  meetsValuePathTarget,
  pathScore,
  sameCell,
  type Cell,
  type GridSize,
  type ValuePathLevel,
} from './engine';

type Phase = 'playing' | 'passed' | 'failed';
type CompareView = 'best' | 'user';

function formatValueScore(value: number): string {
  const rounded = Math.round(value * 100) / 100;
  if (Number.isInteger(rounded)) return String(rounded);
  return rounded.toFixed(2).replace(/0+$/, '').replace(/\.$/, '');
}

const GAP = 2;
const NO_TOUCH_SCROLL =
  Platform.OS === 'web'
    ? ({ touchAction: 'none' } as unknown as ViewStyle)
    : undefined;

function directionArrow(from: Cell, to: Cell): string {
  const rowDelta = to.row - from.row;
  const colDelta = to.col - from.col;
  if (rowDelta === 1) return '↓';
  if (rowDelta === -1) return '↑';
  if (colDelta === 1) return '→';
  return '←';
}

export function ValuePathGame({ onExit, campaign, onResult }: GameScreenProps) {
  const { width, height } = useWindowDimensions();
  const { playPress, playWin } = useSound();
  const boardSize = Math.min(width - 40, Math.floor(height * 0.47), 340);

  const [level, setLevel] = useState<ValuePathLevel>(() =>
    createLevel(
      campaign
        ? GRID_SIZES[Math.floor(Math.random() * GRID_SIZES.length)]
        : 4,
    ),
  );
  const [phase, setPhase] = useState<Phase>('playing');
  const [path, setPath] = useState<Cell[]>(() => [{ ...level.start }]);
  const [hasStarted, setHasStarted] = useState(false);
  const [abandoned, setAbandoned] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [compareView, setCompareView] = useState<CompareView>('best');
  const noticeTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pathRef = useRef<Cell[]>(path);
  const phaseRef = useRef<Phase>(phase);
  const lastPanAtRef = useRef(0);
  const lastPanCellRef = useRef<string | null>(null);
  const roundStartedAtRef = useRef(0);

  pathRef.current = path;
  phaseRef.current = phase;

  const size = level.size;
  const cell = Math.floor((boardSize - GAP * (size + 1)) / size);
  const boardPx = cell * size + GAP * (size + 1);
  const pathSet = useMemo(() => new Set(path.map(cellKey)), [path]);
  const solutionSet = useMemo(
    () => new Set(level.solution.map(cellKey)),
    [level],
  );
  const solutionArrows = useMemo(() => {
    const arrows = new Map<string, string>();
    for (let index = 0; index < level.solution.length - 1; index += 1) {
      arrows.set(
        cellKey(level.solution[index]),
        directionArrow(level.solution[index], level.solution[index + 1]),
      );
    }
    return arrows;
  }, [level.solution]);
  const userArrows = useMemo(() => {
    const arrows = new Map<string, string>();
    for (let index = 0; index < path.length - 1; index += 1) {
      arrows.set(cellKey(path[index]), directionArrow(path[index], path[index + 1]));
    }
    return arrows;
  }, [path]);
  const pathEnd = path[path.length - 1] ?? null;
  const currentScore = useMemo(
    () => pathScore(level, path),
    [level, path],
  );
  const showBest = phase !== 'playing' && compareView === 'best';
  const showUserPath = phase === 'playing' || compareView === 'user';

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

  const commitPath = useCallback((next: Cell[]) => {
    pathRef.current = next;
    setPath(next);
  }, []);

  const newRound = useCallback((nextSize: GridSize) => {
    const nextLevel = createLevel(nextSize);
    setLevel(nextLevel);
    commitPath([{ ...nextLevel.start }]);
    setHasStarted(false);
    setAbandoned(false);
    setPhase('playing');
    setCompareView('best');
    setNotice(null);
    roundStartedAtRef.current = 0;
  }, [commitPath]);

  const recordResult = useCallback(
    (outcome: 'passed' | 'failed' | 'abandoned', score: number, errors: number) => {
      void recordRound({
        gameId: 'value-path',
        durationMs: roundStartedAtRef.current ? Date.now() - roundStartedAtRef.current : 0,
        outcome,
        score,
        correct: outcome === 'passed' ? 1 : 0,
        errors,
        spec: `${level.size}×${level.size}`,
        mode: campaign ? 'campaign' : 'solo',
      });
    },
    [campaign, level.size],
  );

  const undo = useCallback(() => {
    if (phaseRef.current !== 'playing') return;
    const current = pathRef.current;
    if (current.length <= 1) return;
    commitPath(current.slice(0, -1));
    tapFeedback();
  }, [commitPath]);

  const handleCellPress = useCallback(
    (target: Cell) => {
      if (phaseRef.current !== 'playing') return;
      setHasStarted(true);
      if (!roundStartedAtRef.current) roundStartedAtRef.current = Date.now();
      const currentPath = pathRef.current;
      const currentEnd = currentPath[currentPath.length - 1];
      if (!currentEnd) return;
      if (sameCell(target, currentEnd)) return;

      if (
        currentPath.length > 1 &&
        sameCell(target, currentPath[currentPath.length - 2])
      ) {
        undo();
        return;
      }

      if (currentPath.some((cell) => sameCell(cell, target))) {
        showNotice('这条路径已经走过了');
        return;
      }
      if (!isAdjacent(currentEnd, target)) {
        showNotice('只能连接上下左右相邻的格子');
        return;
      }

      const nextPath = [...currentPath, target];
      commitPath(nextPath);
      playPress();
      tapFeedback();

      if (!sameCell(target, level.end)) return;

      const score = pathScore(level, nextPath);
      if (meetsValuePathTarget(score, level.optimalScore)) {
        phaseRef.current = 'passed';
        setPhase('passed');
        setCompareView('best');
        successFeedback();
        playWin();
        recordResult('passed', score, 0);
        if (campaign) onResult?.(true);
      } else {
        phaseRef.current = 'failed';
        setPhase('failed');
        setCompareView('best');
        warnFeedback();
        recordResult('failed', score, 1);
        if (campaign) onResult?.(false);
      }
    },
    [
      campaign,
      commitPath,
      level.end,
      level,
      level.optimalScore,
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
    const column = Math.floor((x - GAP) / (cell + GAP));
    const row = Math.floor((y - GAP) / (cell + GAP));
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

  return (
    <Screen>
      <Header
        title="得失之间"
        onBack={onExit}
        right={
          hasStarted && phase === 'playing' ? (
            <AbandonHeaderButton
              onPress={() => {
                phaseRef.current = 'failed';
                setPhase('failed');
                setCompareView('best');
                setAbandoned(true);
                recordResult('abandoned', pathScore(level, pathRef.current), 0);
                if (campaign) onResult?.(false);
              }}
            />
          ) : campaign || hasStarted || phase !== 'playing' ? undefined : (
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
            <Text style={styles.hudLabel}>当前收益</Text>
            <Text style={styles.score}>{formatValueScore(currentScore)}</Text>
          </View>
          <View style={styles.hudRight}>
            <Text style={styles.hudLabel}>尺寸</Text>
            <Text style={styles.sizeValue}>
              {size} × {size}
            </Text>
          </View>
        </View>

        {!campaign && phase === 'playing' && !hasStarted ? (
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

        <View style={styles.boardArea}>
          <View
            {...panResponder.panHandlers}
            style={[
              styles.board,
              NO_TOUCH_SCROLL,
              { width: boardPx, height: boardPx, padding: GAP, gap: GAP },
            ]}
          >
            {Array.from({ length: size }, (_, row) => (
              <View key={row} style={[styles.boardRow, { gap: GAP }]}>
                {Array.from({ length: size }, (_, col) => {
                  const current = { row, col };
                  const id = cellKey(current);
                  const isStart = sameCell(current, level.start);
                  const isEnd = sameCell(current, level.end);
                  const inPath = showUserPath && pathSet.has(id);
                  const isPathEnd =
                    showUserPath && pathEnd !== null && sameCell(current, pathEnd);
                  const isSolution = showBest && solutionSet.has(id);
                  const solutionArrow = showBest ? solutionArrows.get(id) : undefined;
                  const userArrow =
                    phase !== 'playing' && compareView === 'user'
                      ? userArrows.get(id)
                      : undefined;
                  const operator = level.operators[row]?.[col] ?? '+';
                  const operand = level.operands[row]?.[col] ?? 0;
                  const operatorLabel =
                    operator === '−' || operator === '-'
                      ? '减'
                      : operator === '×'
                        ? '乘'
                        : operator === '÷'
                          ? '除'
                          : '加';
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
                            : `${operatorLabel} ${operand}`
                      }${inPath ? '，路径上' : ''}`}
                      style={({ pressed }) => [
                        styles.cell,
                        { width: cell, height: cell },
                        isSolution && styles.solutionCell,
                        isStart && styles.startCell,
                        isEnd && styles.endCell,
                        inPath && !isStart && !isEnd && styles.pathCell,
                        isPathEnd && styles.pathEndCell,
                        pressed && phase === 'playing' && styles.cellPressed,
                      ]}
                    >
                      {isStart ? (
                        <Text style={[styles.cellMark, styles.startMark]}>起</Text>
                      ) : isEnd ? (
                        <Text style={[styles.cellMark, styles.endMark]}>终</Text>
                      ) : (
                        <Text
                          style={[
                            styles.valueText,
                            {
                              color:
                                operator === '×'
                                  ? '#3E6C8A'
                                  : operator === '÷'
                                    ? '#6B4E86'
                                    : operator === '−' || operator === '-'
                                      ? '#B8432F'
                                      : '#3F704F',
                            },
                          ]}
                        >
                          {`${operator}${operand}`}
                        </Text>
                      )}
                      {solutionArrow ? (
                        <Text style={styles.solutionArrow}>{solutionArrow}</Text>
                      ) : null}
                      {userArrow ? (
                        <Text style={styles.userPathArrow}>{userArrow}</Text>
                      ) : null}
                    </Pressable>
                  );
                })}
              </View>
            ))}
          </View>
        </View>

        {phase === 'playing' ? (
          <Text style={styles.hint}>
            从起点按住滑动，也可逐格点击；到达终点立即结算。
          </Text>
        ) : null}

        {phase === 'passed' || phase === 'failed' ? (
          <View style={styles.resultCard}>
            <Text style={styles.resultTitle}>
              {phase === 'passed'
                ? Math.abs(currentScore - level.optimalScore) < 0.001
                  ? '最高收益。'
                  : '达标通关。'
                : abandoned
                  ? '已放弃。'
                  : '未达到通关标准。'}
            </Text>
            <Text style={styles.resultText}>
              {phase === 'passed'
                ? compareView === 'best'
                  ? `你的路径收益 ${formatValueScore(currentScore)}，达到最优收益 ${formatValueScore(level.optimalScore)} 的 75% 以上，通关。金色格和箭头是最优路径。`
                  : `这是你刚才的路径，收益 ${formatValueScore(currentScore)}，达到通关标准。绿色箭头是你的行进方向，点「查看最优路径」进行对比。`
                : abandoned
                  ? '这一局已放弃。金色格和箭头是这一关的最优路径。'
                  : compareView === 'best'
                    ? `你的路径收益 ${formatValueScore(currentScore)}，未达到最优收益 ${formatValueScore(level.optimalScore)} 的 75%。金色格和箭头是最优路径。`
                    : `这是你刚才的路径，收益 ${formatValueScore(currentScore)}。绿色箭头是你的行进方向，点「查看最优路径」进行对比。`}
            </Text>
            {phase === 'passed' || phase === 'failed' ? (
              <View style={styles.compareRow}>
                <PillButton
                  label={compareView === 'best' ? '查看我的路径' : '查看最优路径'}
                  onPress={() =>
                    setCompareView((current) => (current === 'best' ? 'user' : 'best'))
                  }
                />
              </View>
            ) : null}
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
          {size}×{size} · 每格按 + − × ÷ 运算 · 达到最优 75% 通关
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
  score: {
    marginTop: 2,
    fontSize: 32,
    lineHeight: 36,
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
  pathCell: {
    backgroundColor: colors.sageTint,
  },
  pathEndCell: {
    borderWidth: 2,
    borderColor: colors.sage,
  },
  solutionCell: {
    backgroundColor: '#F5E6BE',
    borderWidth: 2,
    borderColor: '#C9A45B',
  },
  solutionArrow: {
    position: 'absolute',
    top: 2,
    right: 4,
    fontSize: 20,
    lineHeight: 23,
    fontWeight: '800',
    color: '#9A6F16',
    textShadowColor: 'rgba(255, 249, 235, 0.95)',
    textShadowRadius: 3,
    textShadowOffset: { width: 0, height: 0 },
  },
  userPathArrow: {
    position: 'absolute',
    top: 2,
    right: 4,
    fontSize: 20,
    lineHeight: 23,
    fontWeight: '800',
    color: '#2F6B46',
    textShadowColor: 'rgba(255, 249, 235, 0.95)',
    textShadowRadius: 3,
    textShadowOffset: { width: 0, height: 0 },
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
  valueText: {
    fontSize: 15,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
  },
  hint: {
    textAlign: 'center',
    fontSize: 10.5,
    lineHeight: 17,
    letterSpacing: 0.4,
    color: colors.inkMuted,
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
  compareRow: {
    marginTop: 12,
  },
  notice: {
    position: 'absolute',
    alignSelf: 'center',
    bottom: 52,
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
