import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
  type ScrollViewInstance,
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
  BALL_COUNT,
  BALL_MAX_MAX,
  BALL_MAX_MIN,
  BALL_MAX_OPTIONS,
  attentionResultMessage,
  ballsForRender,
  changeAppearance,
  createBalls,
  DEFAULT_MAX_BALLS,
  ROUND_MS,
  separateBalls,
  spawnBall,
  stepBalls,
  withRandomVelocity,
  type Ball,
} from './engine';

type Phase = 'ready' | 'moving' | 'frozen' | 'passed' | 'failed';

export function AttentionBallGame({ onExit, campaign, onResult }: GameScreenProps) {
  const { width, height } = useWindowDimensions();
  const { playPress, playWin } = useSound();
  const boxSize = Math.min(width - 40, Math.floor(height * 0.46), 360);

  const [phase, setPhase] = useState<Phase>('ready');
  const [maxBalls, setMaxBalls] = useState(() =>
    campaign ? 18 + Math.floor(Math.random() * 5) : DEFAULT_MAX_BALLS,
  );
  const [balls, setBalls] = useState<Ball[]>(() => createBalls(boxSize));
  const ballsRef = useRef(balls);
  const nextBallIdRef = useRef(BALL_COUNT);
  const [timeLeft, setTimeLeft] = useState(ROUND_MS);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [abandoned, setAbandoned] = useState(false);
  const maxScrollRef = useRef<ScrollViewInstance>(null);

  useEffect(() => {
    if (phase !== 'ready' || campaign) return;
    const index = BALL_MAX_OPTIONS.indexOf(maxBalls);
    if (index < 0) return;
    const timer = setTimeout(() => {
      maxScrollRef.current?.scrollTo({
        x: Math.max(0, index * 46 - 110),
        animated: false,
      });
    }, 80);
    return () => clearTimeout(timer);
  }, [campaign, maxBalls, phase]);
  const startedAt = useRef<number | null>(null);
  const runningRef = useRef(false);
  const appearanceTimer = useRef<ReturnType<typeof setInterval> | null>(null);
  const growthTimer = useRef<ReturnType<typeof setInterval> | null>(null);

  const targetId = balls.find((ball) => ball.isTarget)?.id ?? 0;

  const applyBalls = useCallback((next: Ball[]) => {
    ballsRef.current = next;
    setBalls(next);
  }, []);

  const prepareReady = useCallback(() => {
    runningRef.current = false;
    startedAt.current = null;
    nextBallIdRef.current = BALL_COUNT;
    setPhase('ready');
    setAbandoned(false);
    setSelectedId(null);
    setTimeLeft(ROUND_MS);
    applyBalls(createBalls(boxSize));
  }, [applyBalls, boxSize]);

  const startGame = useCallback(() => {
    playPress();
    applyBalls(withRandomVelocity(ballsRef.current));
    setSelectedId(null);
    setTimeLeft(ROUND_MS);
    setPhase('moving');
    setAbandoned(false);
    startedAt.current = Date.now();
  }, [applyBalls, playPress]);

  useEffect(() => {
    if (phase !== 'moving') return;
    runningRef.current = true;
    let frame = 0;
    let last = performance.now();

    const loop = (now: number) => {
      if (!runningRef.current) return;
      const dt = Math.min(0.034, Math.max(0, (now - last) / 1000));
      last = now;
      applyBalls(stepBalls(ballsRef.current, dt, boxSize));

      const elapsed = startedAt.current ? Date.now() - startedAt.current : 0;
      const left = Math.max(0, ROUND_MS - elapsed);
      setTimeLeft(left);
      if (left <= 0) {
        runningRef.current = false;
        if (appearanceTimer.current) {
          clearInterval(appearanceTimer.current);
          appearanceTimer.current = null;
        }
        applyBalls(separateBalls(ballsRef.current, boxSize, 6));
        setPhase('frozen');
        return;
      }
      frame = requestAnimationFrame(loop);
    };

    frame = requestAnimationFrame(loop);
    return () => {
      runningRef.current = false;
      cancelAnimationFrame(frame);
    };
  }, [applyBalls, boxSize, phase]);

  useEffect(() => {
    if (phase !== 'moving') return;
    appearanceTimer.current = setInterval(() => {
      applyBalls(changeAppearance(ballsRef.current, boxSize));
    }, 650);
    return () => {
      if (appearanceTimer.current) {
        clearInterval(appearanceTimer.current);
        appearanceTimer.current = null;
      }
    };
  }, [applyBalls, boxSize, phase]);

  // 每 1.2 秒增加一颗小球，直到达到用户选择的上限；新球只出现在空白处。
  useEffect(() => {
    if (phase !== 'moving') return;
    growthTimer.current = setInterval(() => {
      const current = ballsRef.current;
      if (current.length >= maxBalls) return;
      const next = spawnBall(current, boxSize, nextBallIdRef.current);
      if (!next) return;
      nextBallIdRef.current += 1;
      const moving = withRandomVelocity([next])[0];
      applyBalls([...current, moving]);
    }, 1200);
    return () => {
      if (growthTimer.current) {
        clearInterval(growthTimer.current);
        growthTimer.current = null;
      }
    };
  }, [applyBalls, boxSize, maxBalls, phase]);

  const guess = useCallback(
    (id: number) => {
      if (phase !== 'frozen') return;
      setSelectedId(id);
      const passed = id === targetId;
      void recordRound({
        gameId: 'attention-ball',
        durationMs: startedAt.current ? Date.now() - startedAt.current : 0,
        outcome: passed ? 'passed' : 'failed',
        score: ballsRef.current.length,
        correct: passed ? 1 : 0,
        errors: passed ? 0 : 1,
        spec: `${maxBalls} 颗球`,
        mode: campaign ? 'campaign' : 'solo',
      });
      if (passed) {
        setPhase('passed');
        successFeedback();
        tapFeedback();
        playWin();
        if (campaign) onResult?.(true);
      } else {
        setPhase('failed');
        warnFeedback();
        if (campaign) onResult?.(false);
      }
    },
    [campaign, maxBalls, onResult, phase, playWin, targetId],
  );

  const revealTarget = phase === 'passed' || phase === 'failed';
  const timeRatio = Math.max(0, Math.min(1, timeLeft / ROUND_MS));
  const renderBalls = ballsForRender(balls);

  return (
    <Screen>
      <Header
        title="小球追踪"
        onBack={onExit}
        right={
          phase === 'moving' || phase === 'frozen' ? (
            <AbandonHeaderButton
              onPress={() => {
                setPhase('failed');
                setAbandoned(true);
                setSelectedId(null);
                void recordRound({
                  gameId: 'attention-ball',
                  durationMs: startedAt.current ? Date.now() - startedAt.current : 0,
                  outcome: 'abandoned',
                  score: ballsRef.current.length,
                  spec: `${maxBalls} 颗球`,
                  mode: campaign ? 'campaign' : 'solo',
                });
                if (campaign) onResult?.(false);
              }}
            />
          ) : undefined
        }
      />

      <View style={styles.body}>
        <View style={styles.hud}>
          <View>
            <Text style={styles.hudLabel}>目标</Text>
            <Text style={styles.targetLabel}>A</Text>
          </View>
          <View style={styles.hudRight}>
            <Text style={styles.hudLabel}>剩余</Text>
            <Text style={[styles.timer, timeLeft <= 5000 && styles.timerUrgent]}>
              {Math.ceil(timeLeft / 1000)}
              <Text style={styles.timerUnit}>s</Text>
            </Text>
          </View>
        </View>

        <View style={styles.progressTrack}>
          <View
            style={[
              styles.progressFill,
              {
                width: `${Math.round(timeRatio * 100)}%` as `${number}%`,
                backgroundColor:
                  phase === 'passed'
                    ? colors.sage
                    : timeLeft <= 5000
                      ? colors.coral
                      : colors.inkSoft,
              },
            ]}
          />
        </View>

        <View style={styles.boardArea}>
          <View
            style={[styles.box, { width: boxSize, height: boxSize }]}
            accessibilityLabel="小球追踪方框"
          >
            {renderBalls.map((ball) => {
              const isRevealedTarget = revealTarget && ball.id === targetId;
              const isWrongPick =
                phase === 'failed' && selectedId !== null && ball.id === selectedId;
              const showBadge =
                ball.id === targetId &&
                (phase === 'ready' || phase === 'passed' || phase === 'failed');
              return (
                <Pressable
                  key={ball.id}
                  onPress={() => guess(ball.id)}
                  disabled={phase !== 'frozen'}
                  accessibilityRole="button"
                  accessibilityLabel={
                    isRevealedTarget
                      ? '小球 A，正确答案'
                      : `小球 ${ball.id + 1}`
                  }
                  style={({ pressed }) => [
                    styles.ball,
                    {
                      left: ball.x - ball.r,
                      top: ball.y - ball.r,
                      width: ball.r * 2,
                      height: ball.r * 2,
                      borderRadius: ball.r,
                      backgroundColor: ball.color,
                      zIndex: ball.isTarget ? 10_000 : Math.round(ball.r * 10),
                    },
                    isRevealedTarget && styles.targetBall,
                    isWrongPick && styles.wrongBall,
                    isRevealedTarget && styles.ballRaised,
                    isWrongPick && styles.ballRaised,
                    pressed && phase === 'frozen' && styles.ballPressed,
                  ]}
                >
                  {showBadge ? (
                    <View style={styles.aBadge}>
                      <Text style={styles.aBadgeText}>A</Text>
                    </View>
                  ) : null}
                </Pressable>
              );
            })}
          </View>
        </View>

        {phase === 'ready' ? (
          <View style={styles.readyFooter}>
            {!campaign ? (
              <View style={styles.maxPicker}>
                <Text style={styles.maxLabel}>
                  最多小球 · {maxBalls} 颗
                </Text>
                <ScrollView
                  ref={maxScrollRef}
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentOffset={{
                    x: Math.max(0, BALL_MAX_OPTIONS.indexOf(maxBalls) * 46 - 110),
                    y: 0,
                  }}
                  style={styles.maxScroll}
                  contentContainerStyle={styles.maxOptions}
                >
                  {BALL_MAX_OPTIONS.map((option) => (
                    <PillButton
                      key={option}
                      label={String(option)}
                      active={maxBalls === option}
                      onPress={() => setMaxBalls(option)}
                      accessibilityLabel={`最多 ${option} 颗小球`}
                    />
                  ))}
                </ScrollView>
                <Text style={styles.maxHint}>
                  左右滑动，选择 {BALL_MAX_MIN}–{BALL_MAX_MAX} 颗
                </Text>
              </View>
            ) : null}
            <Text style={styles.hint}>颜色不同的小球就是 A，记住它。</Text>
            <ActionButton label="开始追踪" onPress={startGame} />
          </View>
        ) : null}

        {phase === 'moving' ? (
          <Text style={styles.hint}>跟住 A，20 秒后点出它。</Text>
        ) : null}

        {phase === 'frozen' ? (
          <Text style={styles.hint}>停！点击你认为是 A 的小球。</Text>
        ) : null}

        {phase === 'passed' || phase === 'failed' ? (
          <View style={styles.resultCard}>
            <Text style={styles.resultTitle}>
              {abandoned
                ? '已放弃。'
                : attentionResultMessage(balls.length, phase === 'passed')}
            </Text>
            <Text style={styles.resultText}>
              {phase === 'passed'
                ? '点击正确，你找到了 A。'
                : abandoned
                  ? '这一局已放弃，正确答案已经标出 A。'
                  : '绿色高亮并标着 A 的小球才是正确答案。'}
            </Text>
            {!campaign ? (
              <View style={styles.resultActions}>
                <ActionButton label="再来一局" onPress={prepareReady} />
                <ActionButton label="回到首页" variant="ghost" onPress={onExit} />
              </View>
            ) : null}
          </View>
        ) : null}

        {phase === 'ready' || phase === 'moving' || phase === 'frozen' ? (
          <Text style={styles.footerText}>
            {balls.length} / {maxBalls} 颗小球 · 颜色和大小一直变化
          </Text>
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
  targetLabel: {
    marginTop: 2,
    fontSize: 34,
    lineHeight: 38,
    fontWeight: '500',
    color: colors.coral,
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
  timerUrgent: {
    color: colors.coral,
  },
  timerUnit: {
    fontSize: 13,
  },
  progressTrack: {
    marginTop: 8,
    height: 4,
    borderRadius: 999,
    backgroundColor: 'rgba(45, 42, 37, 0.09)',
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    borderRadius: 999,
  },
  boardArea: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 12,
  },
  box: {
    borderWidth: 1,
    borderColor: colors.lineStrong,
    backgroundColor: '#EFE8DC',
    overflow: 'hidden',
  },
  ball: {
    position: 'absolute',
    shadowColor: '#4D3D2D',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.18,
    shadowRadius: 5,
    elevation: 2,
  },
  ballRaised: {
    zIndex: 3,
  },
  targetBall: {
    borderWidth: 4,
    borderColor: '#3F704F',
    shadowColor: '#3F704F',
    shadowOpacity: 0.5,
    shadowRadius: 12,
  },
  wrongBall: {
    borderWidth: 4,
    borderColor: '#B8432F',
  },
  ballPressed: {
    opacity: 0.7,
  },
  aBadge: {
    position: 'absolute',
    top: 2,
    right: 2,
    width: 18,
    height: 18,
    borderRadius: 9,
    backgroundColor: colors.ink,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: colors.bg,
  },
  aBadgeText: {
    fontSize: 10,
    fontWeight: '700',
    color: colors.sun,
  },
  readyFooter: {
    alignItems: 'center',
    gap: 12,
    paddingBottom: 4,
  },
  maxPicker: {
    width: '100%',
    alignItems: 'center',
    gap: 6,
  },
  maxScroll: {
    width: '100%',
    flexGrow: 0,
  },
  maxOptions: {
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 16,
  },
  maxHint: {
    fontSize: 9,
    letterSpacing: 0.6,
    color: colors.inkMuted,
  },
  maxLabel: {
    fontSize: 10,
    letterSpacing: 0.8,
    color: colors.inkMuted,
  },
  hint: {
    textAlign: 'center',
    fontSize: 11,
    lineHeight: 17,
    letterSpacing: 0.4,
    color: colors.inkMuted,
  },
  footerText: {
    marginTop: 8,
    textAlign: 'center',
    fontSize: 9.5,
    letterSpacing: 0.6,
    color: colors.inkMuted,
  },
  resultCard: {
    marginTop: 4,
    marginBottom: 4,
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
});
