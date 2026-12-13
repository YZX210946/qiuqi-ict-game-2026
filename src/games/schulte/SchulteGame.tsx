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
import { useSound } from '../../lib/sound';
import { recordRound } from '../../lib/telemetry';
import { colors, radii } from '../../theme';
import type { GameScreenProps } from '../types';
import {
  getSchulteLayout,
  pickSchulteRound,
  SCHULTE_COUNTS,
  SHAPE_LABELS,
  SHAPES,
  type SchulteRound,
  type SchulteShape,
} from './layouts';
import { loadSchulteBest, saveSchulteBest } from './records';

function shuffleNumbers(count: number): number[] {
  const numbers = Array.from({ length: count }, (_, index) => index + 1);
  for (let index = numbers.length - 1; index > 0; index -= 1) {
    const swap = Math.floor(Math.random() * (index + 1));
    [numbers[index], numbers[swap]] = [numbers[swap], numbers[index]];
  }
  return numbers;
}

interface SchulteCompletionProps {
  round: SchulteRound;
  elapsed: number;
  mistakes: number;
  best: number | null;
  isNewRecord: boolean;
  campaign?: boolean;
  abandoned?: boolean;
  onReplay: () => void;
  onExit: () => void;
}

function SchulteCompletion({
  round,
  elapsed,
  mistakes,
  best,
  isNewRecord,
  campaign,
  abandoned,
  onReplay,
  onExit,
}: SchulteCompletionProps) {
  return (
    <View style={styles.completionWrap}>
      <View style={styles.completionCard}>
        <Text style={styles.completionEyebrow}>舒尔特</Text>
        <Text style={styles.completionTitle}>
          {abandoned ? '已放弃。' : '全找到了。'}
        </Text>
        <Text style={styles.completionSub}>
          {abandoned
            ? campaign
              ? '这一局已结束。'
              : '这一局已结束，可以重新选择规格再来一局。'
            : `${SHAPE_LABELS[round.shape]} · ${round.count} 个数字 · ${
                mistakes > 0 ? `点错 ${mistakes} 次` : '没有点错'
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

        {!campaign ? (
          <View style={styles.completionActions}>
            <ActionButton label="再来一局" onPress={onReplay} />
            <ActionButton label="回到首页" variant="ghost" onPress={onExit} />
          </View>
        ) : null}
      </View>
    </View>
  );
}

export function SchulteGame({ onExit, campaign, onResult }: GameScreenProps) {
  const { width, height } = useWindowDimensions();
  const { playPress, playWin } = useSound();

  const boardSize = Math.max(260, Math.floor(Math.min(width - 40, 360, height * 0.47)));

  const [round, setRound] = useState<SchulteRound>(() => pickSchulteRound());
  const [numbers, setNumbers] = useState<number[]>(() => shuffleNumbers(round.count));
  const [roundKey, setRoundKey] = useState(0);
  const [next, setNext] = useState(1);
  const [mistakes, setMistakes] = useState(0);
  const [wrongNumber, setWrongNumber] = useState<number | null>(null);
  const [elapsed, setElapsed] = useState(0);
  const [running, setRunning] = useState(false);
  const [completed, setCompleted] = useState(false);
  const [abandoned, setAbandoned] = useState(false);
  const [best, setBest] = useState<number | null>(null);
  const [newRecord, setNewRecord] = useState(false);

  const startTime = useRef<number | null>(null);
  const wrongTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const layout = getSchulteLayout(round.shape, round.count);

  useEffect(() => {
    let active = true;
    setBest(null);
    loadSchulteBest(round.shape, round.count).then((value) => {
      if (!active) return;
      setBest((current) => (current === null ? value : current));
    });
    return () => {
      active = false;
    };
  }, [round.shape, round.count]);

  useEffect(() => {
    if (!running || completed) return;
    const timer = setInterval(() => {
      if (startTime.current !== null) {
        setElapsed(Date.now() - startTime.current);
      }
    }, 200);
    return () => clearInterval(timer);
  }, [completed, running]);

  useEffect(
    () => () => {
      if (wrongTimer.current) clearTimeout(wrongTimer.current);
    },
    [],
  );

  const startNewGame = useCallback((shape: SchulteShape, count: number) => {
    const nextCount = SCHULTE_COUNTS.includes(count as (typeof SCHULTE_COUNTS)[number])
      ? count
      : 36;
    const nextRound: SchulteRound = { shape, count: nextCount };
    setRound(nextRound);
    setNumbers(shuffleNumbers(nextRound.count));
    setRoundKey((value) => value + 1);
    setNext(1);
    setMistakes(0);
    setWrongNumber(null);
    setElapsed(0);
    setRunning(false);
    setCompleted(false);
    setAbandoned(false);
    setNewRecord(false);
    startTime.current = null;
    if (wrongTimer.current) clearTimeout(wrongTimer.current);
  }, []);

  const ensureTimer = useCallback(() => {
    if (startTime.current !== null) return;
    startTime.current = Date.now();
    setRunning(true);
  }, []);

  const handleNumberPress = useCallback(
    (value: number) => {
      if (completed || value < next) return;
      ensureTimer();
      playPress();

      if (value === next) {
        tapFeedback();
        if (next >= round.count) {
          const finalElapsed = startTime.current
            ? Date.now() - startTime.current
            : elapsed;
          setElapsed(finalElapsed);
          setRunning(false);
          setCompleted(true);
          successFeedback();
          playWin();
          if (best === null || finalElapsed < best) {
            setBest(finalElapsed);
            setNewRecord(true);
            void saveSchulteBest(round.shape, round.count, finalElapsed);
          }
          void recordRound({
            gameId: 'schulte',
            durationMs: finalElapsed,
            outcome: 'passed',
            score: finalElapsed,
            errors: mistakes,
            maxCombo: round.count,
            spec: `${round.count} 数字 · ${SHAPE_LABELS[round.shape]}`,
            mode: campaign ? 'campaign' : 'solo',
          });
          if (campaign) onResult?.(true);
          return;
        }
        setNext(next + 1);
        return;
      }

      warnFeedback();
      setMistakes((value) => value + 1);
      setWrongNumber(value);
      if (wrongTimer.current) clearTimeout(wrongTimer.current);
      wrongTimer.current = setTimeout(() => {
        setWrongNumber(null);
        wrongTimer.current = null;
      }, 420);
    },
    [best, campaign, completed, elapsed, ensureTimer, mistakes, next, onResult, playPress, playWin, round.count, round.shape],
  );

  if (completed || abandoned) {
    return (
      <Screen>
        <Header title="舒尔特" onBack={onExit} />
        <SchulteCompletion
          round={round}
          elapsed={elapsed}
          mistakes={mistakes}
          best={best}
          isNewRecord={newRecord}
          campaign={campaign}
          abandoned={abandoned}
          onReplay={() => startNewGame(round.shape, round.count)}
          onExit={onExit}
        />
      </Screen>
    );
  }

  return (
    <Screen>
      <Header
        title="舒尔特"
        onBack={onExit}
        right={
          running && !completed && !abandoned ? (
            <AbandonHeaderButton
              onPress={() => {
                setRunning(false);
                setAbandoned(true);
                void recordRound({
                  gameId: 'schulte',
                  durationMs: startTime.current ? Date.now() - startTime.current : elapsed,
                  outcome: 'abandoned',
                  errors: mistakes,
                  spec: `${round.count} 数字 · ${SHAPE_LABELS[round.shape]}`,
                  mode: campaign ? 'campaign' : 'solo',
                });
                if (campaign) onResult?.(false);
              }}
            />
          ) : campaign || running || completed ? undefined : (
            <Pressable
              onPress={() => startNewGame(round.shape, round.count)}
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
            <Text style={styles.hudLabel}>下一个</Text>
            <Text style={styles.nextNumber}>{next}</Text>
          </View>
          <View style={styles.hudRight}>
            <Text style={styles.hudLabel}>用时</Text>
            <Text style={styles.timer}>{formatDuration(elapsed)}</Text>
          </View>
        </View>

        <View style={styles.subRow}>
          <Text style={styles.subText}>
            {SHAPE_LABELS[round.shape]} · {round.count} 个数字
          </Text>
          <Text style={styles.subText}>
            {next - 1} / {round.count}
          </Text>
        </View>

        {!campaign && !running && !completed ? (
          <>
            <View style={styles.shapeRow}>
              {SHAPES.map((shape) => (
                <PillButton
                  key={shape}
                  label={SHAPE_LABELS[shape]}
                  active={shape === round.shape}
                  onPress={() => startNewGame(shape, round.count)}
                  accessibilityLabel={`${SHAPE_LABELS[shape]}布局`}
                />
              ))}
            </View>

            <View style={styles.countRow}>
              {SCHULTE_COUNTS.map((count) => (
                <PillButton
                  key={count}
                  label={String(count)}
                  active={count === round.count}
                  onPress={() => startNewGame(round.shape, count)}
                  accessibilityLabel={`${count} 个数字`}
                />
              ))}
            </View>
          </>
        ) : null}

        <View style={styles.boardArea}>
          <View style={[styles.board, { width: boardSize, height: boardSize }]}>
            {round.shape === 'circle' ? (
              <View
                pointerEvents="none"
                style={[
                  styles.circleGuide,
                  {
                    width: boardSize * 0.96,
                    height: boardSize * 0.96,
                    borderRadius: boardSize * 0.48,
                  },
                ]}
              />
            ) : null}
            {round.shape === 'star' ? (
              <Text
                pointerEvents="none"
                style={[
                  styles.starGuide,
                  {
                    width: boardSize,
                    height: boardSize,
                    fontSize: boardSize * 0.92,
                    lineHeight: boardSize * 0.98,
                  },
                ]}
              >
                ★
              </Text>
            ) : null}
            {layout.guides?.map((point, index) => (
              <View
                key={`guide-${index}`}
                pointerEvents="none"
                style={[
                  styles.guideDot,
                  {
                    left: point.x * boardSize - 1.25,
                    top: point.y * boardSize - 1.25,
                  },
                ]}
              />
            ))}

            {layout.points.map((point, index) => {
              const number = numbers[index];
              if (number === undefined) return null;
              const diameter = point.size * boardSize;
              const done = number < next;
              const wrong = wrongNumber === number;
              return (
                <Pressable
                  key={`${roundKey}-${number}`}
                  onPress={() => handleNumberPress(number)}
                  disabled={done}
                  accessibilityRole="button"
                  accessibilityLabel={`数字 ${number}`}
                  accessibilityState={{ disabled: done }}
                  style={({ pressed }) => [
                    styles.numberButton,
                    {
                      left: point.x * boardSize - diameter / 2,
                      top: point.y * boardSize - diameter / 2,
                      width: diameter,
                      height: diameter,
                      borderRadius:
                        round.shape === 'grid'
                          ? Math.min(10, diameter * 0.28)
                          : diameter / 2,
                    },
                    done && styles.numberButtonDone,
                    wrong && styles.numberButtonWrong,
                    pressed && !done && styles.numberButtonPressed,
                  ]}
                >
                  <Text
                    style={[
                      styles.numberText,
                      { fontSize: Math.max(9, diameter * 0.4) },
                      done && styles.numberTextDone,
                      wrong && styles.numberTextWrong,
                    ]}
                  >
                    {number}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>

        <View style={styles.footerRow}>
          <Text style={styles.tip}>从 1 开始按顺序点，点错不中断。</Text>
          <Text style={styles.bestText}>
            {best === null ? '首次挑战' : `最佳 ${formatDuration(best)}`}
          </Text>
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
  headerAction: {
    fontSize: 12,
    letterSpacing: 1,
    color: colors.inkSoft,
  },
  hud: {
    marginTop: 6,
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
  nextNumber: {
    marginTop: 2,
    fontSize: 38,
    lineHeight: 42,
    fontWeight: '500',
    letterSpacing: 0.5,
    color: colors.ink,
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
  subRow: {
    marginTop: 4,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  subText: {
    fontSize: 10.5,
    letterSpacing: 0.8,
    color: colors.inkMuted,
  },
  shapeRow: {
    marginTop: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  countRow: {
    marginTop: 8,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  boardArea: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  board: {
    position: 'relative',
  },
  circleGuide: {
    position: 'absolute',
    left: '2%',
    top: '2%',
    borderWidth: 1,
    borderColor: 'rgba(45, 42, 37, 0.08)',
    borderStyle: 'dashed',
  },
  starGuide: {
    position: 'absolute',
    left: 0,
    top: 0,
    textAlign: 'center',
    color: 'rgba(45, 42, 37, 0.028)',
    fontWeight: '400',
  },
  guideDot: {
    position: 'absolute',
    width: 2.5,
    height: 2.5,
    borderRadius: 1.25,
    backgroundColor: 'rgba(45, 42, 37, 0.14)',
  },
  numberButton: {
    position: 'absolute',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.line,
    shadowColor: '#8A7860',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.07,
    shadowRadius: 5,
    elevation: 1,
  },
  numberButtonDone: {
    backgroundColor: colors.sageTint,
    borderColor: 'transparent',
    opacity: 0.42,
    shadowOpacity: 0,
    elevation: 0,
  },
  numberButtonWrong: {
    backgroundColor: colors.coralTint,
    borderColor: colors.coral,
  },
  numberButtonPressed: {
    transform: [{ scale: 0.94 }],
    backgroundColor: colors.bgSoft,
  },
  numberText: {
    fontWeight: '500',
    color: colors.ink,
    fontVariant: ['tabular-nums'],
  },
  numberTextDone: {
    color: colors.inkMuted,
  },
  numberTextWrong: {
    color: colors.coral,
  },
  footerRow: {
    marginTop: 6,
    marginBottom: 10,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  tip: {
    fontSize: 10.5,
    letterSpacing: 0.4,
    color: colors.inkMuted,
  },
  bestText: {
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
  completionActions: {
    marginTop: 26,
    width: '100%',
    gap: 10,
  },
});
