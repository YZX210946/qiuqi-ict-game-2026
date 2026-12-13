import { useCallback, useEffect, useRef, useState } from 'react';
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
import { SizeSlider } from '../../components/SizeSlider';
import { formatDuration } from '../../lib/format';
import {
  clearFeedback,
  fillFeedback,
  markFeedback,
  successFeedback,
  tapFeedback,
  warnFeedback,
} from '../../lib/haptics';
import { loadGameThemeId } from '../../lib/recordStore';
import { useSound } from '../../lib/sound';
import { recordRound } from '../../lib/telemetry';
import { colors, radii } from '../../theme';
import type { GameScreenProps } from '../types';
import {
  gameThemeById,
  normalizeGameThemeId,
  type GameThemeId,
} from '../gameThemes';
import {
  clampNonogramSize,
  createEmptyGrid,
  createPuzzle,
  isSolved,
  NONOGRAM_MAX,
  NONOGRAM_MIN,
  type LineStatus,
  type NonogramPuzzle,
} from './engine';
import { loadNonogramBest, saveNonogramBest } from './records';

function sameSize(width: number, height: number, puzzle: NonogramPuzzle): boolean {
  return puzzle.width === width && puzzle.height === height;
}

const PASS_MESSAGES = ['一击即中！', '哎哟，不错哦。', '好险。'] as const;
const FAILURE_MESSAGES = [
  '给你机会不中用啊',
  '哎，可惜。',
  '只是手滑。',
  '事不过三。',
] as const;

type CellTool = 'mark' | 'fill';
type StrokeMode =
  | 'set-fill'
  | 'clear-fill'
  | 'set-mark'
  | 'clear-mark'
  | 'overwrite-fill'
  | 'overwrite-mark'
  | 'none';

const NO_TOUCH_SCROLL =
  Platform.OS === 'web'
    ? ({ touchAction: 'none' } as unknown as ViewStyle)
    : undefined;

const CELL_TOOLS: Array<{ key: CellTool; label: string }> = [
  { key: 'mark', label: '标识' },
  { key: 'fill', label: '填充色块' },
];

interface NonogramCompletionProps {
  width: number;
  height: number;
  elapsed: number;
  best: number | null;
  isNewRecord: boolean;
  solution: boolean[][];
  onBackToAnswer: () => void;
  campaign?: boolean;
  abandoned?: boolean;
  message?: string;
  onReplay: () => void;
  onExit: () => void;
}

function NonogramCompletion({
  width,
  height,
  elapsed,
  best,
  isNewRecord,
  solution,
  onBackToAnswer,
  campaign,
  abandoned,
  message,
  onReplay,
  onExit,
}: NonogramCompletionProps) {
  const answerCell = Math.max(
    14,
    Math.min(22, Math.floor(220 / Math.max(width, height))),
  );
  return (
    <View style={styles.completionWrap}>
      <View style={styles.completionCard}>
        <Text style={styles.completionEyebrow}>数织</Text>
        <Text style={styles.completionTitle}>
          {abandoned ? '已放弃。' : '完全正确。'}
        </Text>
        <Text style={styles.completionSub}>
          {abandoned
            ? '下面是这局的正确答案。'
            : `${width} × ${height} · 行与列的线索全部吻合`}
        </Text>
        {!abandoned && message ? (
          <Text style={styles.completionMessage}>{message}</Text>
        ) : null}

        {!abandoned ? (
          <>
            <Text style={styles.completionTime}>{formatDuration(elapsed)}</Text>
            <Text style={styles.completionBest}>
              {isNewRecord || best === null
                ? '新的最佳'
                : `最佳 ${formatDuration(Math.min(best, elapsed))}`}
            </Text>
          </>
        ) : null}

        <View style={styles.answerBlock}>
          <Text style={styles.answerLabel}>正确答案</Text>
          <View style={styles.answerGrid}>
            {solution.map((row, rowIndex) => (
              <View key={rowIndex} style={styles.answerRow}>
                {row.map((filled, columnIndex) => (
                  <View
                    key={columnIndex}
                    style={[
                      styles.answerCell,
                      filled && styles.answerCellFilled,
                      { width: answerCell, height: answerCell },
                    ]}
                  />
                ))}
              </View>
            ))}
          </View>
        </View>

        {!campaign ? (
          <>
            {!abandoned ? (
              <Pressable
                onPress={onBackToAnswer}
                accessibilityRole="button"
                accessibilityLabel="查看我的答案"
                hitSlop={6}
                style={styles.answerBack}
              >
                <Text style={styles.answerBackText}>查看我的答案</Text>
              </Pressable>
            ) : null}

            <View style={styles.completionActions}>
              <ActionButton label="再来一局" onPress={onReplay} />
              <ActionButton label="回到首页" variant="ghost" onPress={onExit} />
            </View>
          </>
        ) : null}
      </View>
    </View>
  );
}

export function NonogramGame({ onExit, campaign, onResult }: GameScreenProps) {
  const { width: screenWidth, height: screenHeight } = useWindowDimensions();
  const { playTap, playWin } = useSound();

  const [initialSize] = useState(() =>
    campaign
      ? {
          width: 6 + Math.floor(Math.random() * 5),
          height: 6 + Math.floor(Math.random() * 5),
        }
      : { width: 6, height: 6 },
  );
  const [puzzle, setPuzzle] = useState<NonogramPuzzle>(() =>
    createPuzzle(initialSize.width, initialSize.height),
  );
  const [fills, setFills] = useState<boolean[][]>(() =>
    createEmptyGrid(puzzle.width, puzzle.height),
  );
  const [marks, setMarks] = useState<boolean[][]>(() =>
    createEmptyGrid(puzzle.width, puzzle.height),
  );
  const [tool, setTool] = useState<CellTool>('fill');
  const [themeId, setThemeId] = useState<GameThemeId>('ivory');
  const theme = gameThemeById(themeId);
  const [elapsed, setElapsed] = useState(0);
  const [running, setRunning] = useState(false);
  const [completed, setCompleted] = useState(false);
  const [abandoned, setAbandoned] = useState(false);
  const [failed, setFailed] = useState(false);
  const [submissionCount, setSubmissionCount] = useState(0);
  const [conflictRows, setConflictRows] = useState<Set<number>>(() => new Set());
  const [conflictColumns, setConflictColumns] = useState<Set<number>>(
    () => new Set(),
  );
  const [submitNotice, setSubmitNotice] = useState<string | null>(null);
  const [completionMessage, setCompletionMessage] = useState<string | null>(null);
  const [failureMessage, setFailureMessage] = useState<string | null>(null);
  const [abandonedFills, setAbandonedFills] = useState<boolean[][] | null>(null);
  const [showUserAnswer, setShowUserAnswer] = useState(false);
  const [showSummary, setShowSummary] = useState(false);
  const [best, setBest] = useState<number | null>(null);
  const [newRecord, setNewRecord] = useState(false);
  const startTime = useRef<number | null>(null);
  const fillsRef = useRef(fills);
  const marksRef = useRef(marks);
  const completedRef = useRef(completed);
  const abandonedRef = useRef(abandoned);
  const failedRef = useRef(failed);
  const MAX_SUBMISSIONS = 3;
  const lastPanAtRef = useRef(0);
  const lastPanCellRef = useRef<string | null>(null);
  const panStartCellRef = useRef<{ row: number; column: number } | null>(null);
  const panStartPointRef = useRef<{ x: number; y: number } | null>(null);
  const panMovedRef = useRef(false);
  const strokeModeRef = useRef<StrokeMode>('none');
  const undoStackRef = useRef<
    Array<{ fills: boolean[][]; marks: boolean[][] }>
  >([]);
  const strokeSnapshotRef = useRef<{
    fills: boolean[][];
    marks: boolean[][];
  } | null>(null);
  const strokePushedRef = useRef(false);
  const [canUndo, setCanUndo] = useState(false);

  fillsRef.current = fills;
  marksRef.current = marks;
  completedRef.current = completed;
  abandonedRef.current = abandoned;
  failedRef.current = failed;
  const revealed = abandoned || failed;

  const rowClueWidth = 64;
  const clueHeight = 82;
  const cell = Math.max(
    18,
    Math.min(
      Math.floor((screenWidth - 40 - rowClueWidth) / puzzle.width),
      Math.floor((screenHeight * 0.44) / puzzle.height),
      38,
    ),
  );
  const gridWidth = cell * puzzle.width;
  const gridHeight = cell * puzzle.height;
  const totalWidth = rowClueWidth + gridWidth;
  const totalHeight = clueHeight + gridHeight;
  const clueFontSize = Math.max(12, Math.min(14, cell * 0.4));
  const clueLineHeight = Math.round(clueFontSize * 1.08);
  const displayFills = revealed
    ? showUserAnswer
      ? abandonedFills ?? fills
      : puzzle.solution
    : fills;
  const displayMarks = revealed && !showUserAnswer ? marks.map((row) => row.map(() => false)) : marks;
  const showingCorrectAnswer = revealed && !showUserAnswer;
  const specLocked = running || completed || revealed;
  const rowStatuses: LineStatus[] = puzzle.rowClues.map((_, row) =>
    conflictRows.has(row) ? 'wrong' : 'pending',
  );
  const colStatuses: LineStatus[] = puzzle.colClues.map((_, column) =>
    conflictColumns.has(column) ? 'wrong' : 'pending',
  );

  useEffect(() => {
    let active = true;
    setBest(null);
    loadNonogramBest(puzzle.width, puzzle.height).then((value) => {
      if (!active) return;
      setBest((current) => (current === null ? value : current));
    });
    return () => {
      active = false;
    };
  }, [puzzle.width, puzzle.height]);

  useEffect(() => {
    let active = true;
    loadGameThemeId().then((value) => {
      if (active && value) setThemeId(normalizeGameThemeId(value));
    });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!running || completed) return;
    const timer = setInterval(() => {
      if (startTime.current !== null) {
        setElapsed(Date.now() - startTime.current);
      }
    }, 250);
    return () => clearInterval(timer);
  }, [completed, running]);

  const ensureTimer = useCallback(() => {
    if (startTime.current !== null) return;
    startTime.current = Date.now();
    setRunning(true);
  }, []);

  const startNewGame = useCallback((nextWidth: number, nextHeight: number) => {
    const width = clampNonogramSize(nextWidth);
    const height = clampNonogramSize(nextHeight);
    const next = createPuzzle(width, height);
    setPuzzle(next);
    const emptyFills = createEmptyGrid(next.width, next.height);
    const emptyMarks = createEmptyGrid(next.width, next.height);
    fillsRef.current = emptyFills;
    marksRef.current = emptyMarks;
    setFills(emptyFills);
    setMarks(emptyMarks);
    setElapsed(0);
    setRunning(false);
    setCompleted(false);
    setAbandoned(false);
    setFailed(false);
    setSubmissionCount(0);
    setConflictRows(new Set());
    setConflictColumns(new Set());
    setSubmitNotice(null);
    setCompletionMessage(null);
    setFailureMessage(null);
    setAbandonedFills(null);
    setShowUserAnswer(false);
    setShowSummary(false);
    setNewRecord(false);
    undoStackRef.current = [];
    strokeSnapshotRef.current = null;
    strokePushedRef.current = false;
    setCanUndo(false);
    startTime.current = null;
  }, []);

  const selectSize = useCallback(
    (nextWidth: number, nextHeight: number) => {
      if (specLocked) return;
      if (sameSize(nextWidth, nextHeight, puzzle)) return;
      startNewGame(nextWidth, nextHeight);
    },
    [puzzle, specLocked, startNewGame],
  );

  const finishIfSolved = useCallback(
    () => {
      const finalElapsed = startTime.current ? Date.now() - startTime.current : elapsed;
      setElapsed(finalElapsed);
      setRunning(false);
      setCompleted(true);
      setShowSummary(false);
      successFeedback();
      playWin();
      if (best === null || finalElapsed < best) {
        setBest(finalElapsed);
        setNewRecord(true);
        void saveNonogramBest(puzzle.width, puzzle.height, finalElapsed);
      }
      void recordRound({
        gameId: 'nonogram',
        durationMs: finalElapsed,
        outcome: 'passed',
        score: finalElapsed,
        errors: submissionCount,
        spec: `${puzzle.width}×${puzzle.height}`,
        mode: campaign ? 'campaign' : 'solo',
      });
    },
    [best, campaign, elapsed, playWin, puzzle, submissionCount],
  );

  const clearValidationFeedback = useCallback(() => {
    setConflictRows((current) => (current.size === 0 ? current : new Set()));
    setConflictColumns((current) => (current.size === 0 ? current : new Set()));
    setSubmitNotice(null);
  }, []);

  const abandonGame = () => {
    if (completed || revealed) return;
    setRunning(false);
    setAbandonedFills(fills.map((row) => [...row]));
    setShowUserAnswer(false);
    setAbandoned(true);
    setShowSummary(false);
    setConflictRows(new Set());
    setConflictColumns(new Set());
    setSubmitNotice(null);
    void recordRound({
      gameId: 'nonogram',
      durationMs: startTime.current ? Date.now() - startTime.current : elapsed,
      outcome: 'abandoned',
      errors: submissionCount,
      spec: `${puzzle.width}×${puzzle.height}`,
      mode: campaign ? 'campaign' : 'solo',
    });
    if (campaign) onResult?.(false);
  };

  const resolveStrokeMode = useCallback(
    (nextTool: CellTool, row: number, column: number): StrokeMode => {
      const filled = fillsRef.current[row][column];
      const marked = marksRef.current[row][column];
      if (nextTool === 'fill') {
        if (filled) return 'clear-fill';
        if (marked) return 'none';
        return 'set-fill';
      }
      if (marked) return 'clear-mark';
      if (filled) return 'none';
      return 'set-mark';
    },
    [],
  );

  const captureUndoSnapshot = useCallback(() => {
    strokeSnapshotRef.current = {
      fills: fillsRef.current.map((values) => [...values]),
      marks: marksRef.current.map((values) => [...values]),
    };
    strokePushedRef.current = false;
  }, []);

  const recordUndoSnapshot = useCallback(() => {
    if (strokePushedRef.current) return;
    const snapshot = strokeSnapshotRef.current;
    if (!snapshot) return;
    undoStackRef.current = [...undoStackRef.current, snapshot];
    strokePushedRef.current = true;
    setCanUndo(true);
  }, []);

  /** 一次笔画/点击只做一种动作：空白处落下则整笔添加，同状态处落下则整笔清除。 */
  const applyStrokeCell = useCallback(
    (mode: StrokeMode, row: number, column: number): boolean => {
      if (mode === 'none') return false;
      const filled = fillsRef.current[row][column];
      const marked = marksRef.current[row][column];

      if (mode === 'set-fill') {
        if (filled || marked) return false;
        recordUndoSnapshot();
        const nextFills = fillsRef.current.map((values, rowIndex) =>
          rowIndex === row
            ? values.map((value, columnIndex) =>
                columnIndex === column ? true : value,
              )
            : values,
        );
        fillsRef.current = nextFills;
        setFills(nextFills);
        fillFeedback();
        clearValidationFeedback();
        return true;
      }

      if (mode === 'clear-fill') {
        if (!filled) return false;
        recordUndoSnapshot();
        const nextFills = fillsRef.current.map((values, rowIndex) =>
          rowIndex === row
            ? values.map((value, columnIndex) =>
                columnIndex === column ? false : value,
              )
            : values,
        );
        fillsRef.current = nextFills;
        setFills(nextFills);
        clearFeedback();
        clearValidationFeedback();
        return true;
      }

      if (mode === 'set-mark') {
        if (filled || marked) return false;
        recordUndoSnapshot();
        const nextMarks = marksRef.current.map((values, rowIndex) =>
          rowIndex === row
            ? values.map((value, columnIndex) =>
                columnIndex === column ? true : value,
              )
            : values,
        );
        marksRef.current = nextMarks;
        setMarks(nextMarks);
        markFeedback();
        clearValidationFeedback();
        return true;
      }

      if (mode === 'overwrite-fill') {
        if (filled && !marked) return false;
        recordUndoSnapshot();
        const nextFills = fillsRef.current.map((values, rowIndex) =>
          rowIndex === row
            ? values.map((value, columnIndex) =>
                columnIndex === column ? true : value,
              )
            : values,
        );
        const nextMarks = marksRef.current.map((values, rowIndex) =>
          rowIndex === row
            ? values.map((value, columnIndex) =>
                columnIndex === column ? false : value,
              )
            : values,
        );
        fillsRef.current = nextFills;
        marksRef.current = nextMarks;
        setFills(nextFills);
        setMarks(nextMarks);
        fillFeedback();
        clearValidationFeedback();
        return true;
      }

      if (mode === 'overwrite-mark') {
        if (marked && !filled) return false;
        recordUndoSnapshot();
        const nextFills = fillsRef.current.map((values, rowIndex) =>
          rowIndex === row
            ? values.map((value, columnIndex) =>
                columnIndex === column ? false : value,
              )
            : values,
        );
        const nextMarks = marksRef.current.map((values, rowIndex) =>
          rowIndex === row
            ? values.map((value, columnIndex) =>
                columnIndex === column ? true : value,
              )
            : values,
        );
        fillsRef.current = nextFills;
        marksRef.current = nextMarks;
        setFills(nextFills);
        setMarks(nextMarks);
        markFeedback();
        clearValidationFeedback();
        return true;
      }

      if (!marked) return false;
      recordUndoSnapshot();
      const nextMarks = marksRef.current.map((values, rowIndex) =>
        rowIndex === row
          ? values.map((value, columnIndex) =>
              columnIndex === column ? false : value,
            )
          : values,
      );
      marksRef.current = nextMarks;
      setMarks(nextMarks);
      clearFeedback();
      clearValidationFeedback();
      return true;
    },
    [clearFeedback, clearValidationFeedback, fillFeedback, markFeedback, recordUndoSnapshot],
  );

  /** 点击没有起笔先后关系：直接按当前工具覆盖，重复点击同种状态则清除。 */
  const resolveClickMode = useCallback(
    (nextTool: CellTool, row: number, column: number): StrokeMode => {
      const filled = fillsRef.current[row][column];
      const marked = marksRef.current[row][column];
      if (nextTool === 'fill') {
        if (filled) return 'clear-fill';
        if (marked) return 'overwrite-fill';
        return 'set-fill';
      }
      if (marked) return 'clear-mark';
      if (filled) return 'overwrite-mark';
      return 'set-mark';
    },
    [],
  );

  const handleCellClick = useCallback(
    (row: number, column: number) => {
      if (completedRef.current || abandonedRef.current || failedRef.current || failedRef.current) return;
      ensureTimer();
      captureUndoSnapshot();
      if (applyStrokeCell(resolveClickMode(tool, row, column), row, column)) {
        playTap();
      }
    },
    [
      applyStrokeCell,
      captureUndoSnapshot,
      ensureTimer,
      playTap,
      resolveClickMode,
      tool,
    ],
  );

  const submitAnswer = useCallback(() => {
    if (completedRef.current || abandonedRef.current || failedRef.current || failedRef.current) {
      return;
    }
    ensureTimer();
    if (isSolved(fillsRef.current, puzzle.rowClues, puzzle.colClues)) {
      setConflictRows(new Set());
      setConflictColumns(new Set());
      setSubmitNotice(null);
      const attemptNumber = submissionCount + 1;
      setCompletionMessage(
        PASS_MESSAGES[Math.min(PASS_MESSAGES.length - 1, attemptNumber - 1)],
      );
      finishIfSolved();
      return;
    }

    const nextCount = submissionCount + 1;
    const wrongRows = new Set<number>();
    const wrongColumns = new Set<number>();
    for (let row = 0; row < puzzle.height; row += 1) {
      for (let column = 0; column < puzzle.width; column += 1) {
        if (fillsRef.current[row][column] !== puzzle.solution[row][column]) {
          wrongRows.add(row);
          wrongColumns.add(column);
        }
      }
    }
    warnFeedback();

    if (nextCount >= MAX_SUBMISSIONS) {
      setSubmissionCount(MAX_SUBMISSIONS);
      setRunning(false);
      setAbandonedFills(fillsRef.current.map((values) => [...values]));
      setShowUserAnswer(false);
      setFailed(true);
      setShowSummary(false);
      setConflictRows(new Set());
      setConflictColumns(new Set());
      setSubmitNotice(null);
      setFailureMessage(
        FAILURE_MESSAGES[Math.floor(Math.random() * FAILURE_MESSAGES.length)],
      );
      void recordRound({
        gameId: 'nonogram',
        durationMs: startTime.current ? Date.now() - startTime.current : elapsed,
        outcome: 'failed',
        errors: MAX_SUBMISSIONS,
        spec: `${puzzle.width}×${puzzle.height}`,
        mode: campaign ? 'campaign' : 'solo',
      });
      if (campaign) onResult?.(false);
      return;
    }

    setSubmissionCount(nextCount);
    setConflictRows(wrongRows);
    setConflictColumns(wrongColumns);
    setSubmitNotice(
      `第 ${nextCount} 次提交未通过，红色行/列有冲突。还剩 ${MAX_SUBMISSIONS - nextCount} 次机会。`,
    );
  }, [
    MAX_SUBMISSIONS,
    campaign,
    elapsed,
    ensureTimer,
    finishIfSolved,
    onResult,
    puzzle,
    submissionCount,
  ]);

  const undo = useCallback(() => {
    if (completedRef.current || abandonedRef.current || failedRef.current) return;
    const stack = undoStackRef.current;
    const previous = stack[stack.length - 1];
    if (!previous) return;
    undoStackRef.current = stack.slice(0, -1);
    fillsRef.current = previous.fills;
    marksRef.current = previous.marks;
    setFills(previous.fills);
    setMarks(previous.marks);
    setCanUndo(undoStackRef.current.length > 0);
    clearValidationFeedback();
    clearFeedback();
  }, [clearFeedback, clearValidationFeedback]);

  const pointToCell = (x: number, y: number) => {
    const column = Math.floor(x / cell);
    const row = Math.floor(y / cell);
    if (row < 0 || row >= puzzle.height || column < 0 || column >= puzzle.width) {
      return null;
    }
    return { row, column, id: `${row}:${column}` };
  };

  const panGrantHandler = useRef<(x: number, y: number) => void>(() => undefined);
  const panMoveHandler = useRef<(x: number, y: number) => void>(() => undefined);
  const panReleaseHandler = useRef<() => void>(() => undefined);

  panGrantHandler.current = (x: number, y: number) => {
    if (completedRef.current || abandonedRef.current || failedRef.current) return;
    lastPanAtRef.current = Date.now();
    lastPanCellRef.current = null;
    panMovedRef.current = false;
    panStartPointRef.current = { x, y };
    panStartCellRef.current = pointToCell(x, y);
  };

  panMoveHandler.current = (x: number, y: number) => {
    if (completedRef.current || abandonedRef.current || failedRef.current) return;
    lastPanAtRef.current = Date.now();
    const startCell = panStartCellRef.current;
    const startPoint = panStartPointRef.current;
    if (!startCell || !startPoint) return;

    const current = pointToCell(x, y);
    if (!panMovedRef.current) {
      const distance = Math.hypot(x - startPoint.x, y - startPoint.y);
      if (distance < 8) return;
      // 只有真正移动后才进入整笔模式；单纯点击在松手时按单击处理。
      panMovedRef.current = true;
      ensureTimer();
      captureUndoSnapshot();
      strokeModeRef.current = resolveStrokeMode(tool, startCell.row, startCell.column);
      lastPanCellRef.current = `${startCell.row}:${startCell.column}`;
      if (
        applyStrokeCell(
          strokeModeRef.current,
          startCell.row,
          startCell.column,
        )
      ) {
        playTap();
      }
    }

    if (!current || current.id === lastPanCellRef.current) return;
    lastPanCellRef.current = current.id;
    if (applyStrokeCell(strokeModeRef.current, current.row, current.column)) {
      playTap();
    }
  };

  panReleaseHandler.current = () => {
    lastPanAtRef.current = Date.now();
    if (!panMovedRef.current && panStartCellRef.current) {
      handleCellClick(
        panStartCellRef.current.row,
        panStartCellRef.current.column,
      );
    }
    lastPanCellRef.current = null;
    panStartCellRef.current = null;
    panStartPointRef.current = null;
    panMovedRef.current = false;
  };

  const panResponder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onStartShouldSetPanResponderCapture: () => !completedRef.current,
      onMoveShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponderCapture: () => !completedRef.current,
      onPanResponderGrant: (event) => {
        panGrantHandler.current(
          event.nativeEvent.locationX,
          event.nativeEvent.locationY,
        );
      },
      onPanResponderMove: (event) => {
        panMoveHandler.current(
          event.nativeEvent.locationX,
          event.nativeEvent.locationY,
        );
      },
      onPanResponderRelease: () => {
        panReleaseHandler.current();
      },
      onPanResponderTerminate: () => {
        lastPanCellRef.current = null;
        panStartCellRef.current = null;
        panStartPointRef.current = null;
        panMovedRef.current = false;
      },
    }),
  ).current;

  if (completed && showSummary) {
    return (
      <Screen>
        <Header title="数织" onBack={onExit} />
        <NonogramCompletion
          width={puzzle.width}
          height={puzzle.height}
          elapsed={elapsed}
          best={best}
          isNewRecord={newRecord}
          solution={puzzle.solution}
          onBackToAnswer={() => setShowSummary(false)}
          campaign={campaign}
          abandoned={abandoned}
          message={completionMessage ?? undefined}
          onReplay={() => startNewGame(puzzle.width, puzzle.height)}
          onExit={onExit}
        />
      </Screen>
    );
  }

  return (
    <Screen>
      <Header
        title="数织"
        onBack={onExit}
        right={
          completed || revealed ? undefined : running ? (
            <AbandonHeaderButton onPress={abandonGame} />
          ) : campaign ? undefined : (
            <Pressable
              onPress={() => startNewGame(puzzle.width, puzzle.height)}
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
        <View style={styles.centerArea}>
          {!campaign ? (
            <View style={styles.controls}>
              <SizeSlider
                label="宽"
                value={puzzle.width}
                min={NONOGRAM_MIN}
                max={NONOGRAM_MAX}
                onChange={(next) => selectSize(next, puzzle.height)}
                disabled={specLocked}
              />
              <SizeSlider
                label="高"
                value={puzzle.height}
                min={NONOGRAM_MIN}
                max={NONOGRAM_MAX}
                onChange={(next) => selectSize(puzzle.width, next)}
                disabled={specLocked}
              />

              <View style={styles.controlsFooter}>
                <Text style={styles.specHint}>
                  {specLocked ? '本局规格已锁定' : '按住圆点左右滑动调整尺寸'}
                </Text>
                <View style={styles.timerBox}>
                  <Text style={styles.stepperLabel}>用时</Text>
                  <Text style={styles.timer}>{formatDuration(elapsed)}</Text>
                </View>
              </View>
            </View>
          ) : null}

        {revealed ? (
          <View style={[styles.answerTabs, styles.answerTabsRaised]}>
            <PillButton
              label="正确答案"
              active={!showUserAnswer}
              onPress={() => setShowUserAnswer(false)}
              accessibilityLabel="查看正确答案"
            />
            <PillButton
              label="我的答案"
              active={showUserAnswer}
              onPress={() => setShowUserAnswer(true)}
              accessibilityLabel="查看我的答案"
            />
          </View>
        ) : null}

        {failed ? (
          <Text style={styles.failureBanner}>
            {failureMessage ?? '本局失败。'}
          </Text>
        ) : null}

        <View
          style={[
            styles.boardArea,
            {
              // 让表格视觉上落在屏幕正中，而不是被上方规格区压到偏下。
              transform: [
                {
                  translateY: revealed
                    ? 0
                    : -Math.min(40, Math.max(20, screenHeight * 0.05)),
                },
              ],
            },
          ]}
        >
          <View
            style={{
              width: totalWidth,
              height: totalHeight,
              // 线索区在左侧，把整块左移半个线索宽度，让格子本身居中。
              transform: [{ translateX: -rowClueWidth / 2 }],
            }}
          >
            <View
              style={[
                styles.colClues,
                { left: rowClueWidth, width: gridWidth, height: clueHeight },
              ]}
            >
              {puzzle.colClues.map((clue, column) => {
                const status = colStatuses[column];
                return (
                  <View
                    key={column}
                    accessible
                    accessibilityLabel={`第 ${column + 1} 列线索 ${clue.join(' ')}${status === 'correct' ? '，已完成' : status === 'wrong' ? '，有冲突' : ''}`}
                    style={[
                      styles.colClue,
                      { width: cell, height: clueHeight },
                      status === 'correct' && styles.clueCorrect,
                      status === 'wrong' && styles.clueWrong,
                    ]}
                  >
                    {clue.map((value, index) => (
                      <Text
                        key={index}
                        style={[
                          styles.colClueText,
                          {
                            fontSize: clueFontSize,
                            lineHeight: clueLineHeight,
                            color: theme.text,
                          },
                          status === 'correct' && styles.clueCorrectText,
                          status === 'wrong' && styles.clueWrongText,
                        ]}
                      >
                        {value}
                      </Text>
                    ))}
                  </View>
                );
              })}
            </View>

            <View
              style={[
                styles.rowClues,
                { top: clueHeight, width: rowClueWidth, height: gridHeight },
              ]}
            >
              {puzzle.rowClues.map((clue, row) => {
                const status = rowStatuses[row];
                return (
                  <View
                    key={row}
                    accessible
                    accessibilityLabel={`第 ${row + 1} 行线索 ${clue.join(' ')}${status === 'correct' ? '，已完成' : status === 'wrong' ? '，有冲突' : ''}`}
                    style={[
                      styles.rowClue,
                      { width: rowClueWidth, height: cell },
                      status === 'correct' && styles.clueCorrect,
                      status === 'wrong' && styles.clueWrong,
                    ]}
                  >
                    {clue.map((value, index) => (
                      <Text
                        key={index}
                        style={[
                          styles.rowClueText,
                          { fontSize: clueFontSize, color: theme.text },
                          status === 'correct' && styles.clueCorrectText,
                          status === 'wrong' && styles.clueWrongText,
                        ]}
                      >
                        {value}
                      </Text>
                    ))}
                  </View>
                );
              })}
            </View>

            <View
              {...panResponder.panHandlers}
              style={[
                styles.grid,
                NO_TOUCH_SCROLL,
                {
                  left: rowClueWidth,
                  top: clueHeight,
                  width: gridWidth,
                  height: gridHeight,
                },
              ]}
            >
              {displayFills.map((row, rowIndex) => (
                <View key={rowIndex} style={styles.gridRow}>
                  {row.map((filled, columnIndex) => {
                    const marked = displayMarks[rowIndex][columnIndex];
                    return (
                      <Pressable
                        key={columnIndex}
                        onPress={() => {
                          if (Date.now() - lastPanAtRef.current < 350) return;
                          handleCellClick(rowIndex, columnIndex);
                        }}
                        accessibilityRole="button"
                        accessibilityLabel={`第 ${rowIndex + 1} 行第 ${columnIndex + 1} 列，${filled ? '已涂黑' : marked ? '已标记' : '空'}`}
                        style={({ pressed }) => [
                          styles.cell,
                          {
                            width: cell,
                            height: cell,
                            backgroundColor: filled
                              ? showingCorrectAnswer
                                ? '#4F7A5E'
                                : theme.text
                              : theme.tile,
                            borderColor: theme.line,
                            borderRightWidth:
                              columnIndex < puzzle.width - 1 ? 1 : 0,
                            borderBottomWidth:
                              rowIndex < puzzle.height - 1 ? 1 : 0,
                          },
                          pressed && styles.cellPressed,
                        ]}
                      >
                        {marked && !filled ? (
                          <Text
                            style={[
                              styles.cellMark,
                              {
                                fontSize: Math.max(12, cell * 0.5),
                                color: theme.text,
                              },
                            ]}
                          >
                            ×
                          </Text>
                        ) : null}
                      </Pressable>
                    );
                  })}
                </View>
              ))}
            </View>
          </View>
        </View>

        {!completed && !revealed ? (
          <View style={styles.tools}>
          {CELL_TOOLS.map((item) => {
            const active = tool === item.key;
            return (
              <Pressable
                key={item.key}
                onPress={() => {
                  tapFeedback();
                  playTap();
                  setTool(item.key);
                }}
                accessibilityRole="button"
                accessibilityLabel={`选择${item.label}工具`}
                accessibilityState={{ selected: active }}
                style={({ pressed }) => [
                  styles.toolButton,
                  active && styles.toolButtonActive,
                  active && {
                    backgroundColor: theme.text,
                    borderColor: theme.text,
                  },
                  pressed && styles.toolButtonPressed,
                ]}
              >
                {item.key === 'mark' ? (
                  <Text
                    style={[
                      styles.toolCross,
                      { color: active ? theme.tile : theme.text },
                    ]}
                  >
                    ×
                  </Text>
                ) : (
                  <View
                    style={[
                      styles.toolBlock,
                      { backgroundColor: active ? theme.tile : theme.text },
                    ]}
                  />
                )}
              </Pressable>
            );
          })}
        </View>
        ) : null}
      </View>

        {!completed && !revealed ? (
          <View style={styles.submitRow}>
            <Pressable
              onPress={submitAnswer}
              accessibilityRole="button"
              accessibilityLabel="提交答案"
              style={({ pressed }) => [
                styles.submitButton,
                pressed && styles.submitButtonPressed,
              ]}
            >
              <Text style={styles.submitText}>提交答案</Text>
              <Text style={styles.submitMeta}>
                剩余 {MAX_SUBMISSIONS - submissionCount} 次
              </Text>
            </Pressable>
          </View>
        ) : null}

        {revealed ? (
          <View style={styles.abandonBar}>
            <Text style={styles.completeBarText}>
              {failed
                ? '三次提交均未通过，下面是本局正确答案。'
                : showUserAnswer
                  ? '这是你放弃前填写的答案。'
                  : '这是本局的正确答案。'}
            </Text>
            {!campaign ? (
              <View style={styles.abandonActions}>
                <ActionButton
                  label="再来一局"
                  onPress={() => startNewGame(puzzle.width, puzzle.height)}
                />
                <ActionButton label="回到首页" variant="ghost" onPress={onExit} />
              </View>
            ) : null}
          </View>
        ) : null}

        {completed ? (
          <View style={styles.completeBar}>
            <Text style={styles.completeBarText}>
              完全正确。可以先看看自己的答案。
            </Text>
            <ActionButton
              label="查看结算"
              onPress={() => {
                setShowSummary(true);
                if (campaign) onResult?.(true);
              }}
            />
          </View>
        ) : null}

        {!completed && !revealed ? (
          <View style={styles.footerRow}>
            <Text style={[styles.hint, submitNotice && styles.hintError]}>
              {submitNotice ?? '选工具后拖动；整笔可撤销'}
            </Text>
            <View style={styles.footerRight}>
              <Pressable
                onPress={undo}
                disabled={!canUndo}
                accessibilityRole="button"
                accessibilityLabel="撤销上一步"
                accessibilityState={{ disabled: !canUndo }}
                style={({ pressed }) => [
                  styles.undoButton,
                  !canUndo && styles.undoButtonDisabled,
                  pressed && canUndo && styles.undoButtonPressed,
                ]}
              >
                <Text style={styles.undoText}>撤销</Text>
              </Pressable>
              <Text style={styles.bestText}>
                {best === null ? '首次挑战' : `最佳 ${formatDuration(best)}`}
              </Text>
            </View>
          </View>
        ) : null}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  body: {
    flex: 1,
    paddingHorizontal: 20,
  },
  centerArea: {
    flex: 1,
    justifyContent: 'flex-start',
  },
  headerAction: {
    fontSize: 12,
    letterSpacing: 1,
    color: colors.inkSoft,
  },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  abandonRow: {
    marginTop: 10,
    alignItems: 'center',
  },
  abandonPill: {
    minWidth: 88,
    height: 34,
    paddingHorizontal: 18,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.coralTint,
    borderWidth: 1,
    borderColor: 'rgba(224, 138, 114, 0.45)',
  },
  abandonPillPressed: {
    opacity: 0.65,
  },
  abandonPillText: {
    fontSize: 11.5,
    fontWeight: '600',
    letterSpacing: 0.5,
    color: colors.coral,
  },
  answerTabs: {
    marginTop: 10,
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 8,
  },
  answerTabsRaised: {
    zIndex: 5,
    alignSelf: 'center',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 18,
    backgroundColor: colors.bg,
  },
  controls: {
    marginTop: 4,
    gap: 6,
  },
  sizePickerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  pickerLabel: {
    width: 22,
    fontSize: 9.5,
    letterSpacing: 1,
    color: colors.inkMuted,
  },
  sizeScroll: {
    flex: 1,
  },
  sizeOptions: {
    alignItems: 'center',
    gap: 6,
    paddingRight: 6,
  },
  controlsFooter: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    marginTop: 1,
  },
  specHint: {
    fontSize: 9,
    letterSpacing: 0.6,
    color: colors.inkMuted,
  },
  stepper: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  stepperLabel: {
    fontSize: 9.5,
    letterSpacing: 1,
    color: colors.inkMuted,
  },
  stepperLocked: {
    opacity: 0.32,
  },
  stepButton: {
    width: 24,
    height: 24,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.lineStrong,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surface,
  },
  stepButtonDisabled: {
    opacity: 0.28,
  },
  stepButtonPressed: {
    backgroundColor: colors.bgSoft,
  },
  stepButtonText: {
    fontSize: 14,
    lineHeight: 16,
    color: colors.inkSoft,
  },
  stepValue: {
    minWidth: 17,
    textAlign: 'center',
    fontSize: 16,
    fontWeight: '600',
    color: colors.ink,
    fontVariant: ['tabular-nums'],
  },
  timerBox: {
    alignItems: 'flex-end',
  },
  timer: {
    marginTop: 2,
    fontSize: 18,
    lineHeight: 22,
    fontWeight: '500',
    letterSpacing: 0.8,
    color: colors.ink,
    fontVariant: ['tabular-nums'],
  },
  boardArea: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 14,
  },
  colClues: {
    position: 'absolute',
    top: 0,
    flexDirection: 'row',
  },
  colClue: {
    alignItems: 'center',
    justifyContent: 'flex-end',
    paddingBottom: 4,
    borderRadius: 6,
  },
  colClueText: {
    color: colors.inkSoft,
    fontVariant: ['tabular-nums'],
  },
  rowClues: {
    position: 'absolute',
    left: 0,
  },
  rowClue: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    gap: 4,
    paddingRight: 7,
    borderRadius: 6,
  },
  rowClueText: {
    color: colors.inkSoft,
    fontVariant: ['tabular-nums'],
  },
  clueCorrect: {
    backgroundColor: '#D8E9DD',
    borderWidth: 1,
    borderColor: '#B6D2BE',
  },
  clueWrong: {
    backgroundColor: '#F8D1C6',
    borderWidth: 1,
    borderColor: '#E9A18F',
  },
  clueCorrectText: {
    color: '#3F704F',
    fontWeight: '700',
  },
  clueWrongText: {
    color: '#B8432F',
    fontWeight: '700',
  },
  grid: {
    position: 'absolute',
    borderWidth: 1,
    borderColor: colors.lineStrong,
    borderRadius: 0,
    overflow: 'hidden',
    backgroundColor: colors.line,
  },
  gridRow: {
    flexDirection: 'row',
  },
  cell: {
    borderColor: 'rgba(45, 42, 37, 0.2)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  cellMark: {
    color: colors.inkMuted,
    fontWeight: '600',
    lineHeight: 18,
  },
  cellPressed: {
    opacity: 0.7,
  },
  tools: {
    flexDirection: 'row',
    gap: 8,
  },
  toolButton: {
    flex: 1,
    height: 42,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.lineStrong,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  toolButtonActive: {
    backgroundColor: colors.ink,
    borderColor: colors.ink,
  },
  toolButtonPressed: {
    opacity: 0.7,
  },
  toolCross: {
    fontSize: 25,
    lineHeight: 28,
    fontWeight: '500',
  },
  toolBlock: {
    width: 20,
    height: 20,
    borderRadius: 4,
  },
  footerRow: {
    marginTop: 10,
    marginBottom: 8,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  hint: {
    flexShrink: 1,
    fontSize: 10.5,
    letterSpacing: 0.5,
    color: colors.inkMuted,
  },
  bestText: {
    fontSize: 10.5,
    letterSpacing: 0.8,
    color: colors.inkSoft,
  },
  footerRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  submitRow: {
    marginTop: 10,
    alignItems: 'center',
  },
  submitButton: {
    width: '100%',
    minHeight: 44,
    borderRadius: 22,
    backgroundColor: colors.ink,
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
    gap: 10,
  },
  submitButtonPressed: {
    opacity: 0.74,
  },
  submitText: {
    fontSize: 14,
    fontWeight: '700',
    letterSpacing: 1,
    color: '#FFFFFF',
  },
  submitMeta: {
    fontSize: 10,
    letterSpacing: 0.5,
    color: 'rgba(255, 255, 255, 0.72)',
  },
  hintError: {
    color: '#B8432F',
  },
  undoButton: {
    height: 28,
    paddingHorizontal: 12,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.lineStrong,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  undoButtonDisabled: {
    opacity: 0.32,
  },
  undoButtonPressed: {
    opacity: 0.6,
  },
  undoText: {
    fontSize: 11,
    fontWeight: '600',
    letterSpacing: 1,
    color: colors.inkSoft,
  },
  completionWrap: {
    flex: 1,
    paddingHorizontal: 24,
    justifyContent: 'center',
    paddingBottom: 40,
  },
  completionCard: {
    backgroundColor: colors.surface,
    borderRadius: radii.xl,
    borderWidth: 1,
    borderColor: colors.line,
    paddingVertical: 32,
    paddingHorizontal: 26,
    alignItems: 'center',
    shadowColor: '#8A7860',
    shadowOffset: { width: 0, height: 14 },
    shadowOpacity: 0.08,
    shadowRadius: 28,
    elevation: 3,
  },
  completionEyebrow: {
    fontSize: 10,
    letterSpacing: 3,
    color: colors.inkMuted,
  },
  completionTitle: {
    marginTop: 16,
    fontSize: 26,
    fontWeight: '600',
    letterSpacing: 1,
    color: colors.ink,
  },
  completionSub: {
    marginTop: 10,
    fontSize: 12.5,
    lineHeight: 20,
    textAlign: 'center',
    color: colors.inkSoft,
  },
  completionMessage: {
    marginTop: 16,
    fontSize: 30,
    lineHeight: 38,
    fontWeight: '700',
    letterSpacing: 1,
    textAlign: 'center',
    color: colors.coral,
  },
  failureBanner: {
    marginTop: 6,
    alignSelf: 'center',
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderRadius: 18,
    backgroundColor: colors.coralTint,
    fontSize: 18,
    lineHeight: 24,
    fontWeight: '700',
    letterSpacing: 0.8,
    color: '#B8432F',
  },
  completionTime: {
    marginTop: 24,
    fontSize: 42,
    lineHeight: 48,
    fontWeight: '500',
    letterSpacing: 2,
    color: colors.ink,
    fontVariant: ['tabular-nums'],
  },
  completionBest: {
    marginTop: 4,
    fontSize: 11,
    letterSpacing: 1,
    color: colors.inkMuted,
  },
  answerBlock: {
    marginTop: 20,
    alignItems: 'center',
  },
  answerLabel: {
    marginBottom: 8,
    fontSize: 10,
    letterSpacing: 1.4,
    color: colors.inkMuted,
  },
  answerGrid: {
    padding: 1,
    gap: 1,
    backgroundColor: colors.lineStrong,
  },
  answerRow: {
    flexDirection: 'row',
    gap: 1,
  },
  answerCell: {
    backgroundColor: colors.surface,
  },
  answerCellFilled: {
    backgroundColor: '#4F7A5E',
  },
  answerBack: {
    marginTop: 18,
    paddingVertical: 4,
  },
  answerBackText: {
    fontSize: 11,
    letterSpacing: 0.6,
    color: colors.inkSoft,
  },
  completeBar: {
    marginTop: 10,
    borderRadius: radii.lg,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.surface,
    padding: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  completeBarText: {
    flex: 1,
    fontSize: 12.5,
    letterSpacing: 0.4,
    color: colors.inkSoft,
  },
  abandonBar: {
    marginTop: 10,
    borderRadius: radii.lg,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.surface,
    padding: 14,
    gap: 10,
  },
  abandonActions: {
    flexDirection: 'row',
    gap: 10,
  },
  completionActions: {
    marginTop: 26,
    width: '100%',
    gap: 10,
  },
});
