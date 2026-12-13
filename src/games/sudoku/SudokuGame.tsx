import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Pressable,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';

import { ActionButton } from '../../components/ActionButton';
import { AbandonHeaderButton } from '../../components/AbandonHeaderButton';
import { Header } from '../../components/Header';
import { PillButton } from '../../components/PillButton';
import { Screen } from '../../components/Screen';
import { formatDuration } from '../../lib/format';
import { successFeedback, tapFeedback, warnFeedback } from '../../lib/haptics';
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
  createPuzzle,
  findConflicts,
  isSolved,
  randomSudokuSize,
  type Grid,
  type SudokuBoard,
} from './engine';
import { loadSudokuBest, saveSudokuBest } from './records';

interface SelectedCell {
  row: number;
  column: number;
}

const SUDOKU_SIZES = [4, 5, 6, 7, 8] as const;

interface SudokuCompletionProps {
  size: number;
  elapsed: number;
  mistakes: number;
  best: number | null;
  isNewRecord: boolean;
  answer: Grid;
  onBackToAnswer: () => void;
  campaign?: boolean;
  abandoned?: boolean;
  onReplay: () => void;
  onExit: () => void;
}

function SudokuCompletion({
  size,
  elapsed,
  mistakes,
  best,
  isNewRecord,
  answer,
  onBackToAnswer,
  campaign,
  abandoned,
  onReplay,
  onExit,
}: SudokuCompletionProps) {
  const answerCell = Math.max(15, Math.min(25, Math.floor(220 / size)));
  return (
    <View style={styles.completionWrap}>
      <View style={styles.completionCard}>
        <Text style={styles.completionEyebrow}>数独</Text>
        <Text style={styles.completionTitle}>
          {abandoned ? '已放弃。' : '填满了。'}
        </Text>
        <Text style={styles.completionSub}>
          {abandoned
            ? '下面是这局的正确答案。'
            : `${size} × ${size} · 只考虑行与列 · ${
                mistakes > 0 ? `冲突 ${mistakes} 次` : '没有冲突'
              }`}
        </Text>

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
            {answer.map((row, rowIndex) => (
              <View key={rowIndex} style={styles.answerRow}>
                {row.map((cell, columnIndex) => (
                  <View
                    key={columnIndex}
                    style={[
                      styles.answerCell,
                      { width: answerCell, height: answerCell },
                    ]}
                  >
                    <Text
                      style={[
                        styles.answerCellText,
                        {
                          fontSize: Math.max(10, answerCell * 0.52),
                          color: cell.given ? colors.ink : '#3F6A4E',
                        },
                      ]}
                    >
                      {cell.value}
                    </Text>
                  </View>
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

export function SudokuGame({ onExit, campaign, onResult }: GameScreenProps) {
  const { width, height } = useWindowDimensions();
  const { playPress, playWin } = useSound();

  const boardSize = Math.min(width - 40, Math.floor(height * 0.46), 350);
  const [board, setBoard] = useState<SudokuBoard>(() => createPuzzle(randomSudokuSize()));
  const [selected, setSelected] = useState<SelectedCell | null>(null);
  const [mistakes, setMistakes] = useState(0);
  const [elapsed, setElapsed] = useState(0);
  const [running, setRunning] = useState(false);
  const [completed, setCompleted] = useState(false);
  const [abandoned, setAbandoned] = useState(false);
  const [abandonedCells, setAbandonedCells] = useState<Grid | null>(null);
  const [showUserAnswer, setShowUserAnswer] = useState(false);
  const [showSummary, setShowSummary] = useState(false);
  const [best, setBest] = useState<number | null>(null);
  const [newRecord, setNewRecord] = useState(false);
  const [themeId, setThemeId] = useState<GameThemeId>('ivory');
  const theme = gameThemeById(themeId);

  const startTime = useRef<number | null>(null);
  const size = board.size;
  const cells = board.cells;
  const conflicts = findConflicts(cells);
  const solutionCells: Grid = board.solution.map((row, rowIndex) =>
    row.map((value, columnIndex) => ({
      value,
      given: board.cells[rowIndex][columnIndex].given,
    })),
  );
  const displayCells = abandoned
    ? showUserAnswer
      ? abandonedCells ?? cells
      : solutionCells
    : cells;
  const displayConflicts = abandoned
    ? cells.map((row) => row.map(() => false))
    : conflicts;
  const showingCorrectAnswer = abandoned && !showUserAnswer;
  const selectedValue = selected ? cells[selected.row][selected.column] : null;
  const editableSelection = selectedValue !== null && !selectedValue.given;

  useEffect(() => {
    let active = true;
    setBest(null);
    loadSudokuBest(size).then((value) => {
      if (!active) return;
      setBest((current) => (current === null ? value : current));
    });
    return () => {
      active = false;
    };
  }, [size]);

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

  const startNewBoard = useCallback((nextSize: number) => {
    const targetSize = Math.max(4, Math.min(8, Math.floor(nextSize)));
    setBoard(createPuzzle(targetSize));
    setSelected(null);
    setMistakes(0);
    setElapsed(0);
    setRunning(false);
    setCompleted(false);
    setAbandoned(false);
    setAbandonedCells(null);
    setShowUserAnswer(false);
    setShowSummary(false);
    setNewRecord(false);
    startTime.current = null;
  }, []);

  const selectCell = useCallback(
    (row: number, column: number) => {
      if (completed || abandoned) return;
      const cell = cells[row][column];
      if (!cell.given && cell.value > 0) {
        // 已填的数字再点一下即取消，方便直接改错。
        const nextCells: Grid = cells.map((currentRow, rowIndex) =>
          currentRow.map((currentCell, columnIndex) =>
            rowIndex === row && columnIndex === column
              ? { value: 0, given: false }
              : currentCell,
          ),
        );
        setBoard((currentBoard) => ({ ...currentBoard, cells: nextCells }));
        tapFeedback();
      }
      setSelected({ row, column });
    },
    [cells, completed, abandoned],
  );

  const placeNumber = useCallback(
    (value: number) => {
      if (completed || abandoned || !selected || !editableSelection) return;
      const current = cells[selected.row][selected.column];
      if (current.value === value) {
        clearCell();
        return;
      }

      ensureTimer();
      playPress();

      const nextCells: Grid = cells.map((row, rowIndex) =>
        row.map((cell, columnIndex) =>
          rowIndex === selected.row && columnIndex === selected.column
            ? { value, given: false }
            : cell,
        ),
      );
      const nextConflicts = findConflicts(nextCells);
      const conflict = nextConflicts[selected.row][selected.column];
      if (conflict) {
        warnFeedback();
        setMistakes((count) => count + 1);
      } else {
        tapFeedback();
      }

      setBoard((currentBoard) => ({ ...currentBoard, cells: nextCells }));

      if (isSolved(nextCells)) {
        const finalElapsed = startTime.current ? Date.now() - startTime.current : elapsed;
        setElapsed(finalElapsed);
        setRunning(false);
        setCompleted(true);
        setShowSummary(false);
        setSelected(null);
        successFeedback();
        playWin();
        if (best === null || finalElapsed < best) {
          setBest(finalElapsed);
          setNewRecord(true);
          void saveSudokuBest(size, finalElapsed);
        }
        void recordRound({
          gameId: 'sudoku',
          durationMs: finalElapsed,
          outcome: 'passed',
          score: finalElapsed,
          errors: mistakes,
          spec: `${size}×${size}`,
          mode: campaign ? 'campaign' : 'solo',
        });
      }
    },
    [
      best,
      campaign,
      cells,
      completed,
      editableSelection,
      elapsed,
      ensureTimer,
      mistakes,
      onResult,
      playPress,
      playWin,
      selected,
      size,
    ],
  );

  const clearCell = useCallback(() => {
    if (completed || abandoned || !selected || !editableSelection) return;
    const current = cells[selected.row][selected.column];
    if (current.value === 0) return;
    playPress();
    ensureTimer();
    const nextCells: Grid = cells.map((row, rowIndex) =>
      row.map((cell, columnIndex) =>
        rowIndex === selected.row && columnIndex === selected.column
          ? { value: 0, given: false }
          : cell,
      ),
    );
    setBoard((currentBoard) => ({ ...currentBoard, cells: nextCells }));
    tapFeedback();
  }, [abandoned, cells, completed, editableSelection, ensureTimer, playPress, selected]);

  const abandonGame = () => {
    if (completed || abandoned) return;
    setRunning(false);
    setSelected(null);
    setAbandonedCells(cells.map((row) => row.map((cell) => ({ ...cell }))));
    setShowUserAnswer(false);
    setAbandoned(true);
    setShowSummary(false);
    void recordRound({
      gameId: 'sudoku',
      durationMs: startTime.current ? Date.now() - startTime.current : elapsed,
      outcome: 'abandoned',
      errors: mistakes,
      spec: `${size}×${size}`,
      mode: campaign ? 'campaign' : 'solo',
    });
    if (campaign) onResult?.(false);
  };

  if (completed && showSummary) {
    return (
      <Screen>
        <Header title="数独" onBack={onExit} />
        <SudokuCompletion
          size={size}
          elapsed={elapsed}
          mistakes={mistakes}
          best={best}
          isNewRecord={newRecord}
          answer={
            abandoned
              ? board.solution.map((row) =>
                  row.map((value) => ({ value, given: true })),
                )
              : cells
          }
          onBackToAnswer={() => setShowSummary(false)}
          campaign={campaign}
          abandoned={abandoned}
          onReplay={() => startNewBoard(size)}
          onExit={onExit}
        />
      </Screen>
    );
  }

  const cellSize = boardSize / size;
  const keySize = Math.max(27, Math.min(46, Math.floor((boardSize - 6 * (size - 1)) / size)));

  return (
    <Screen>
      <Header
        title="数独"
        onBack={onExit}
        right={
          completed || abandoned ? undefined : running ? (
            <AbandonHeaderButton onPress={abandonGame} />
          ) : campaign ? undefined : (
            <Pressable
              onPress={() => startNewBoard(size)}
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
            <Text style={styles.hudLabel}>规则</Text>
            <Text style={styles.modeText}>只考虑行与列</Text>
          </View>
          <View style={styles.hudRight}>
            <Text style={styles.hudLabel}>用时</Text>
            <Text style={styles.timer}>{formatDuration(elapsed)}</Text>
          </View>
        </View>

        {!campaign && !running && !completed && !abandoned ? (
          <View style={styles.sizeRow}>
            {SUDOKU_SIZES.map((option) => (
              <PillButton
                key={option}
                label={`${option}×${option}`}
                active={option === size}
                onPress={() => {
                  if (option === size) return;
                  playPress();
                  startNewBoard(option);
                }}
                accessibilityLabel={`选择 ${option} 乘 ${option} 盘面`}
              />
            ))}
          </View>
        ) : null}

        {abandoned ? (
          <View style={styles.answerTabs}>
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

        <View style={styles.boardArea}>
          <View
            style={[
              styles.board,
              { width: boardSize, height: boardSize, backgroundColor: theme.line },
            ]}
          >
            {displayCells.map((row, rowIndex) => (
              <View key={rowIndex} style={styles.boardRow}>
                {row.map((cell, columnIndex) => {
                  const isSelected =
                    selected?.row === rowIndex && selected?.column === columnIndex;
                  const inSelectedLine =
                    selected !== null &&
                    (selected.row === rowIndex || selected.column === columnIndex);
                  const conflict = displayConflicts[rowIndex][columnIndex];
                  const isUserFilled = !cell.given && cell.value > 0;
                  return (
                    <Pressable
                      key={columnIndex}
                      onPress={() => selectCell(rowIndex, columnIndex)}
                      accessibilityRole="button"
                      accessibilityLabel={`第 ${rowIndex + 1} 行第 ${columnIndex + 1} 列，${
                        cell.value > 0
                          ? `${cell.value}${cell.given ? '，题目' : '，已填写'}`
                          : '空'
                      }`}
                      style={[
                        styles.cell,
                        { backgroundColor: theme.tile },
                        isUserFilled &&
                          (showingCorrectAnswer
                            ? styles.correctFilledCell
                            : styles.filledCell),
                        inSelectedLine && { backgroundColor: theme.highlight },
                        isSelected && { backgroundColor: theme.highlightStrong },
                        conflict && styles.cellConflict,
                      ]}
                    >
                      <Text
                        style={[
                          styles.cellText,
                          {
                            fontSize: Math.max(13, Math.min(34, cellSize * 0.38)),
                            color: cell.given
                              ? theme.text
                              : showingCorrectAnswer
                                ? '#3F6A4E'
                                : '#70508E',
                          },
                          cell.given && styles.givenText,
                          isUserFilled && styles.filledText,
                          conflict && styles.cellTextConflict,
                        ]}
                      >
                        {cell.value > 0 ? cell.value : ''}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            ))}
          </View>
        </View>

        {abandoned ? (
          <View style={styles.abandonBar}>
            <Text style={styles.completeBarText}>
              {showUserAnswer ? '这是你放弃前填写的答案。' : '这是本局的正确答案。'}
            </Text>
            {!campaign ? (
              <View style={styles.abandonActions}>
                <ActionButton label="再来一局" onPress={() => startNewBoard(size)} />
                <ActionButton label="回到首页" variant="ghost" onPress={onExit} />
              </View>
            ) : null}
          </View>
        ) : completed ? (
          <View style={styles.completeBar}>
            <Text style={styles.completeBarText}>
              填满了。可以先看看自己的答案。
            </Text>
            <ActionButton
              label="查看结算"
              onPress={() => {
                setShowSummary(true);
                if (campaign) onResult?.(true);
              }}
            />
          </View>
        ) : (
          <>
            <Text style={styles.hint}>
              深色是题目，紫色是你填的数字；再点已填数字可取消。
            </Text>

            <View style={styles.keypad}>
              {Array.from({ length: size }, (_, index) => index + 1).map((value) => (
                <Pressable
                  key={value}
                  onPress={() => placeNumber(value)}
                  accessibilityRole="button"
                  accessibilityLabel={`数字 ${value}`}
                  style={({ pressed }) => [
                    styles.key,
                    {
                      width: keySize,
                      height: keySize,
                      backgroundColor: theme.tile,
                      borderColor: theme.line,
                    },
                    pressed && styles.keyPressed,
                  ]}
                >
                  <Text
                    style={[
                      styles.keyText,
                      { fontSize: Math.max(14, keySize * 0.4), color: theme.text },
                    ]}
                  >
                    {value}
                  </Text>
                </Pressable>
              ))}
            </View>

            <View style={styles.footerRow}>
              <Text style={styles.footerText}>冲突 {mistakes}</Text>
              <Text style={styles.footerText}>
                {best === null ? '首次挑战' : `最佳 ${formatDuration(best)}`}
              </Text>
            </View>
          </>
        )}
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
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  hud: {
    marginTop: 4,
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
  },
  sizeRow: {
    marginTop: 10,
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: 6,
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
  modeText: {
    marginTop: 3,
    fontSize: 12.5,
    letterSpacing: 0.8,
    color: colors.inkSoft,
  },
  hudRight: {
    alignItems: 'flex-end',
  },
  hudLabel: {
    fontSize: 9.5,
    letterSpacing: 1.6,
    color: colors.inkMuted,
  },
  timer: {
    marginTop: 4,
    fontSize: 22,
    lineHeight: 26,
    fontWeight: '500',
    letterSpacing: 1,
    color: colors.ink,
    fontVariant: ['tabular-nums'],
  },
  boardArea: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 13,
  },
  board: {
    flexDirection: 'column',
    gap: 1,
    padding: 1,
    borderRadius: 0,
    overflow: 'hidden',
  },
  boardRow: {
    flex: 1,
    flexDirection: 'row',
    gap: 1,
  },
  cell: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  filledCell: {
    backgroundColor: 'rgba(112, 80, 142, 0.1)',
  },
  correctFilledCell: {
    backgroundColor: 'rgba(63, 106, 78, 0.12)',
  },
  cellConflict: {
    backgroundColor: colors.coralTint,
  },
  cellText: {
    fontWeight: '500',
    fontVariant: ['tabular-nums'],
  },
  givenText: {
    fontWeight: '700',
  },
  filledText: {
    fontWeight: '600',
  },
  cellTextConflict: {
    color: colors.coral,
  },
  hint: {
    textAlign: 'center',
    fontSize: 10.5,
    letterSpacing: 0.5,
    color: colors.inkMuted,
  },
  keypad: {
    marginTop: 10,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 6,
  },
  key: {
    borderRadius: 12,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.line,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#8A7860',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.06,
    shadowRadius: 5,
    elevation: 1,
  },
  keyPressed: {
    transform: [{ scale: 0.94 }],
    backgroundColor: colors.bgSoft,
  },
  keyText: {
    fontWeight: '500',
    color: colors.ink,
    fontVariant: ['tabular-nums'],
  },
  footerRow: {
    marginTop: 12,
    marginBottom: 8,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  footerText: {
    fontSize: 10.5,
    letterSpacing: 0.5,
    color: colors.inkMuted,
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
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surface,
  },
  answerCellText: {
    fontWeight: '600',
    color: colors.ink,
    fontVariant: ['tabular-nums'],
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
