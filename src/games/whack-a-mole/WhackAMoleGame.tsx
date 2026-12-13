import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Animated,
  Pressable,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';

import { ActionButton } from '../../components/ActionButton';
import { Header } from '../../components/Header';
import { Screen } from '../../components/Screen';
import { successFeedback, fillFeedback, warnFeedback } from '../../lib/haptics';
import { useSound } from '../../lib/sound';
import { recordRound } from '../../lib/telemetry';
import { colors, radii } from '../../theme';
import type { GameScreenProps } from '../types';
import {
  HOLE_COUNT,
  isSlowSpawn,
  moleDuration,
  pickHole,
  ROUND_MS,
  spawnDelay,
} from './engine';
import { loadMoleBest, saveMoleBest } from './records';

type Phase = 'ready' | 'playing' | 'finished';

function Mole({ size }: { size: number }) {
  const pop = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.spring(pop, {
      toValue: 1,
      friction: 9,
      tension: 220,
      useNativeDriver: true,
    }).start();
  }, [pop]);

  return (
    <Animated.View
      pointerEvents="none"
      style={[
        styles.mole,
        {
          width: size,
          height: size,
          opacity: pop,
          transform: [
            {
              translateY: pop.interpolate({ inputRange: [0, 1], outputRange: [size * 0.28, 0] }),
            },
            {
              scale: pop.interpolate({ inputRange: [0, 1], outputRange: [0.55, 1] }),
            },
          ],
        },
      ]}
    >
      <View
        style={[
          styles.moleEar,
          {
            width: size * 0.27,
            height: size * 0.27,
            borderRadius: size * 0.14,
            left: size * 0.12,
            top: size * 0.06,
          },
        ]}
      />
      <View
        style={[
          styles.moleEar,
          {
            width: size * 0.27,
            height: size * 0.27,
            borderRadius: size * 0.14,
            right: size * 0.12,
            top: size * 0.06,
          },
        ]}
      />
      <View
        style={[
          styles.moleHead,
          {
            width: size * 0.74,
            height: size * 0.68,
            borderRadius: size * 0.37,
            left: size * 0.13,
            top: size * 0.2,
          },
        ]}
      >
        <View
          style={[
            styles.moleEye,
            { width: size * 0.09, height: size * 0.09, borderRadius: size * 0.05, left: size * 0.18, top: size * 0.22 },
          ]}
        />
        <View
          style={[
            styles.moleEye,
            { width: size * 0.09, height: size * 0.09, borderRadius: size * 0.05, right: size * 0.18, top: size * 0.22 },
          ]}
        />
        <View
          style={[
            styles.moleMuzzle,
            {
              width: size * 0.42,
              height: size * 0.25,
              borderRadius: size * 0.13,
              left: size * 0.16,
              bottom: size * 0.05,
            },
          ]}
        >
          <View
            style={[
              styles.moleNose,
              { width: size * 0.13, height: size * 0.1, borderRadius: size * 0.05, top: size * 0.02 },
            ]}
          />
        </View>
      </View>
    </Animated.View>
  );
}

interface MoleCompletionProps {
  score: number;
  best: number | null;
  isNewRecord: boolean;
  campaign?: boolean;
  onReplay: () => void;
  onExit: () => void;
}

function MoleCompletion({
  score,
  best,
  isNewRecord,
  campaign,
  onReplay,
  onExit,
}: MoleCompletionProps) {
  return (
    <View style={styles.completionWrap}>
      <View style={styles.completionCard}>
        <Text style={styles.completionEyebrow}>打地鼠</Text>
        <Text style={styles.completionTitle}>时间到。</Text>
        <Text style={styles.completionSub}>这一局抓到</Text>
        <View style={styles.completionScoreRow}>
          <Text style={styles.completionScore}>{score}</Text>
          <Text style={styles.completionUnit}>只</Text>
        </View>
        <Text style={styles.completionBest}>
          {isNewRecord ? '新的最佳' : best === null ? '首次挑战' : `最佳 ${best} 只`}
        </Text>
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

export function WhackAMoleGame({ onExit, campaign, onResult }: GameScreenProps) {
  const { width, height } = useWindowDimensions();
  const { playPress, playSuccess, playWin } = useSound();

  const boardSize = Math.min(width - 40, 360, height * 0.42);
  const cell = Math.floor(boardSize / 3);
  const board = cell * 3;
  const holeSize = Math.round(cell * 0.72);

  const [phase, setPhase] = useState<Phase>('ready');
  const [score, setScore] = useState(0);
  const [combo, setCombo] = useState(0);
  const [timeLeft, setTimeLeft] = useState(ROUND_MS);
  const [activeHoles, setActiveHoles] = useState<number[]>([]);
  const [best, setBest] = useState<number | null>(null);
  const [newRecord, setNewRecord] = useState(false);
  const comboScale = useRef(new Animated.Value(1)).current;

  const scoreRef = useRef(0);
  const comboRef = useRef(0);
  const maxComboRef = useRef(0);
  const missesRef = useRef(0);
  const bestRef = useRef<number | null>(null);
  const activeRef = useRef<number[]>([]);
  const runningRef = useRef(false);
  const spawnIndexRef = useRef(0);
  const startedAt = useRef<number | null>(null);
  const spawnTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const endTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const tickTimer = useRef<ReturnType<typeof setInterval> | null>(null);
  const hideTimers = useRef<Array<ReturnType<typeof setTimeout>>>([]);

  const syncActive = useCallback((next: number[]) => {
    activeRef.current = next;
    setActiveHoles(next);
  }, []);

  const clearTimers = useCallback(() => {
    if (spawnTimer.current) clearTimeout(spawnTimer.current);
    if (endTimer.current) clearTimeout(endTimer.current);
    if (tickTimer.current) clearInterval(tickTimer.current);
    for (const timer of hideTimers.current) clearTimeout(timer);
    spawnTimer.current = null;
    endTimer.current = null;
    tickTimer.current = null;
    hideTimers.current = [];
  }, []);

  useEffect(() => {
    let active = true;
    loadMoleBest().then((value) => {
      if (!active) return;
      bestRef.current = value;
      setBest(value);
    });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => () => clearTimers(), [clearTimers]);

  useEffect(() => {
    if (combo < 2) return;
    comboScale.setValue(0.82);
    Animated.spring(comboScale, {
      toValue: 1,
      friction: 6,
      tension: 220,
      useNativeDriver: true,
    }).start();
  }, [combo, comboScale]);

  const finishGame = useCallback(() => {
    if (!runningRef.current) return;
    runningRef.current = false;
    clearTimers();
    syncActive([]);
    setTimeLeft(0);
    setPhase('finished');
    const finalScore = scoreRef.current;
    if (bestRef.current === null || finalScore > bestRef.current) {
      bestRef.current = finalScore;
      setBest(finalScore);
      setNewRecord(true);
      void saveMoleBest(finalScore);
    }
    successFeedback();
    playWin();
    void recordRound({
      gameId: 'whack-a-mole',
      durationMs: Math.min(
        ROUND_MS,
        startedAt.current ? Date.now() - startedAt.current : ROUND_MS,
      ),
      outcome: finalScore >= 1 ? 'passed' : 'failed',
      score: finalScore,
      correct: finalScore,
      errors: missesRef.current,
      maxCombo: maxComboRef.current,
      spec: '30 秒 · 9 个洞',
      mode: campaign ? 'campaign' : 'solo',
    });
    if (campaign) onResult?.(finalScore >= 1);
  }, [campaign, clearTimers, onResult, playWin, syncActive]);

  const spawnMole = useCallback(() => {
    if (!runningRef.current) return;
    const elapsed = startedAt.current ? Date.now() - startedAt.current : 0;

    if (activeRef.current.length < 2) {
      const hole = pickHole(activeRef.current);
      if (hole !== null) {
        const slow = isSlowSpawn(spawnIndexRef.current);
        spawnIndexRef.current += 1;
        syncActive([...activeRef.current, hole]);
        const hideTimer = setTimeout(() => {
          if (!runningRef.current) return;
          syncActive(activeRef.current.filter((value) => value !== hole));
          hideTimers.current = hideTimers.current.filter((value) => value !== hideTimer);
        }, moleDuration(elapsed, slow));
        hideTimers.current.push(hideTimer);
      }
    }

    spawnTimer.current = setTimeout(spawnMole, spawnDelay(elapsed));
  }, [syncActive]);

  const startGame = useCallback(() => {
    clearTimers();
    scoreRef.current = 0;
    comboRef.current = 0;
    maxComboRef.current = 0;
    missesRef.current = 0;
    setScore(0);
    setCombo(0);
    setNewRecord(false);
    syncActive([]);
    setTimeLeft(ROUND_MS);
    setPhase('playing');
    runningRef.current = true;
    spawnIndexRef.current = 0;
    startedAt.current = Date.now();
    spawnTimer.current = setTimeout(spawnMole, 420);
    tickTimer.current = setInterval(() => {
      if (!startedAt.current) return;
      setTimeLeft(Math.max(0, ROUND_MS - (Date.now() - startedAt.current)));
    }, 100);
    endTimer.current = setTimeout(finishGame, ROUND_MS);
  }, [clearTimers, finishGame, spawnMole, syncActive]);

  const catchMole = useCallback(
    (hole: number) => {
      if (!runningRef.current || !activeRef.current.includes(hole)) return;
      playSuccess();
      fillFeedback();
      syncActive(activeRef.current.filter((value) => value !== hole));
      scoreRef.current += 1;
      comboRef.current += 1;
      if (comboRef.current > maxComboRef.current) {
        maxComboRef.current = comboRef.current;
      }
      setScore(scoreRef.current);
      setCombo(comboRef.current);
    },
    [fillFeedback, playSuccess, syncActive],
  );

  const missMole = useCallback(() => {
    if (!runningRef.current) return;
    playPress();
    warnFeedback();
    missesRef.current += 1;
    if (comboRef.current !== 0) {
      comboRef.current = 0;
      setCombo(0);
    }
  }, [playPress]);

  const handleHolePress = useCallback(
    (hole: number) => {
      if (!runningRef.current) return;
      if (activeRef.current.includes(hole)) catchMole(hole);
      else missMole();
    },
    [catchMole, missMole],
  );

  if (phase === 'finished') {
    return (
      <Screen>
        <Header title="打地鼠" onBack={onExit} />
        <MoleCompletion
          score={score}
          best={best}
          isNewRecord={newRecord}
          campaign={campaign}
          onReplay={startGame}
          onExit={onExit}
        />
      </Screen>
    );
  }

  return (
    <Screen>
      <Header
        title="打地鼠"
        onBack={onExit}
        right={
          phase === 'playing' && !campaign ? (
            <Pressable
              onPress={startGame}
              accessibilityRole="button"
              accessibilityLabel="重新开始"
              hitSlop={8}
            >
              <Text style={styles.headerAction}>重开</Text>
            </Pressable>
          ) : undefined
        }
      />

      <View style={styles.body}>
        <View style={styles.hud}>
          <View>
            <Text style={styles.hudLabel}>抓到</Text>
            <Text style={styles.score}>{score}</Text>
          </View>
          <View style={styles.hudRight}>
            <Text style={styles.hudLabel}>剩余</Text>
            <Text style={[styles.timer, timeLeft <= 5000 && styles.timerUrgent]}>
              {Math.ceil(timeLeft / 1000)}
              <Text style={styles.timerUnit}>s</Text>
            </Text>
          </View>
        </View>

        <View style={styles.boardArea}>
          {phase === 'playing' && combo >= 2 ? (
            <Animated.View
              style={[
                styles.comboBanner,
                combo >= 5 && styles.comboBannerHot,
                { transform: [{ scale: comboScale }] },
              ]}
              pointerEvents="none"
            >
              <Text style={[styles.comboText, combo >= 5 && styles.comboTextHot]}>
                连击 ×{combo}
              </Text>
            </Animated.View>
          ) : null}
          <View style={[styles.board, { width: board, height: board }]}>
            {Array.from({ length: HOLE_COUNT }, (_, index) => {
              const active = activeHoles.includes(index);
              return (
                <Pressable
                  key={index}
                  onPress={() => handleHolePress(index)}
                  accessibilityRole="button"
                  accessibilityLabel={`第 ${index + 1} 个洞，${active ? '有地鼠' : '空'}`}
                  style={[styles.cell, { width: cell, height: cell }]}
                >
                  <View
                    style={[
                      styles.hole,
                      { width: holeSize, height: holeSize, borderRadius: holeSize / 2 },
                    ]}
                  >
                    <View
                      style={[
                        styles.holeInner,
                        {
                          width: holeSize * 0.84,
                          height: holeSize * 0.84,
                          borderRadius: holeSize * 0.42,
                        },
                      ]}
                    />
                    {active ? <Mole size={holeSize} /> : null}
                  </View>
                </Pressable>
              );
            })}
          </View>
        </View>

        {phase === 'ready' ? (
          <View style={styles.startArea}>
            <Text style={styles.readyText}>
              {campaign
                ? '随机关卡：30 秒内至少抓住 1 只地鼠。'
                : '30 秒内，尽量多点中弹出的地鼠。'}
            </Text>
            <ActionButton label="开始" onPress={startGame} />
          </View>
        ) : (
          <Text style={styles.hint}>点中弹出的地鼠就算抓住。</Text>
        )}

        <View style={styles.footerRow}>
          <Text style={styles.footerText}>地鼠会越来越快</Text>
          <Text style={styles.footerText}>
            {best === null ? '首次挑战' : `最佳 ${best} 只`}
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
    fontSize: 38,
    lineHeight: 42,
    fontWeight: '500',
    color: colors.ink,
    fontVariant: ['tabular-nums'],
  },
  timer: {
    marginTop: 4,
    fontSize: 22,
    lineHeight: 26,
    fontWeight: '500',
    letterSpacing: 0.5,
    color: colors.ink,
    fontVariant: ['tabular-nums'],
  },
  timerUrgent: {
    color: colors.coral,
  },
  timerUnit: {
    fontSize: 13,
    letterSpacing: 0.5,
  },
  boardArea: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  comboBanner: {
    position: 'absolute',
    top: 8,
    alignSelf: 'center',
    paddingHorizontal: 22,
    paddingVertical: 10,
    borderRadius: 999,
    backgroundColor: colors.coralTint,
    borderWidth: 2,
    borderColor: '#E9A18F',
    zIndex: 3,
  },
  comboBannerHot: {
    backgroundColor: colors.ink,
    borderColor: colors.ink,
  },
  comboText: {
    fontSize: 22,
    lineHeight: 26,
    fontWeight: '700',
    letterSpacing: 1.5,
    color: '#B8432F',
  },
  comboTextHot: {
    color: colors.sun,
  },
  board: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  cell: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  hole: {
    backgroundColor: '#D9C6B0',
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'visible',
  },
  holeInner: {
    backgroundColor: '#A98B6F',
  },
  mole: {
    position: 'absolute',
    left: 0,
    bottom: 0,
  },
  moleEar: {
    position: 'absolute',
    backgroundColor: '#9C7252',
  },
  moleHead: {
    position: 'absolute',
    backgroundColor: '#B0835D',
  },
  moleEye: {
    position: 'absolute',
    backgroundColor: '#3A2A1E',
  },
  moleMuzzle: {
    position: 'absolute',
    backgroundColor: '#E9D4B9',
    alignItems: 'center',
  },
  moleNose: {
    backgroundColor: '#4A3528',
  },
  hint: {
    textAlign: 'center',
    fontSize: 10.5,
    letterSpacing: 0.5,
    color: colors.inkMuted,
  },
  readyText: {
    textAlign: 'center',
    fontSize: 11.5,
    letterSpacing: 0.4,
    color: colors.inkSoft,
    marginBottom: 12,
  },
  startArea: {
    alignItems: 'center',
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
    color: colors.inkSoft,
  },
  completionScoreRow: {
    marginTop: 6,
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 6,
  },
  completionScore: {
    fontSize: 52,
    lineHeight: 58,
    fontWeight: '500',
    letterSpacing: 1,
    color: colors.ink,
    fontVariant: ['tabular-nums'],
  },
  completionUnit: {
    marginBottom: 8,
    fontSize: 13,
    color: colors.inkSoft,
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
