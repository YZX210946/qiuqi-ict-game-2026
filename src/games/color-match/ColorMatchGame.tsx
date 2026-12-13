import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Animated,
  Pressable,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';

import { ActionButton } from '../../components/ActionButton';
import { Header } from '../../components/Header';
import { Screen } from '../../components/Screen';
import { tapFeedback, warnFeedback } from '../../lib/haptics';
import { loadColorRecord, saveColorRecord } from '../../lib/recordStore';
import { mergeColorRecord } from '../../lib/records';
import { useSound } from '../../lib/sound';
import { recordRound } from '../../lib/telemetry';
import { colors, radii } from '../../theme';
import type { GameScreenProps } from '../types';
import {
  challengeMemory,
  getLevelChallenge,
  REACTION_MS,
  type ChallengeMemory,
  type ColorChallenge,
  type ColorToken,
} from './levels';

interface PhysicalColorButtonProps {
  color: ColorToken;
  size: number;
  pressed: boolean;
  held: boolean;
  disabled: boolean;
  shake: Animated.Value;
  onPress: () => void;
  onPressIn: () => void;
  onPressOut: () => void;
}

/**
 * 真实材质按键：嵌在米色面板里的圆形凹槽，
 * 彩色键帽带顶部受光、底部暗面和接触阴影；
 * 按下时圆形键帽整体略微缩小并变暗，松手回弹。
 */
function PhysicalColorButton({
  color,
  size,
  pressed,
  held,
  disabled,
  shake,
  onPress,
  onPressIn,
  onPressOut,
}: PhysicalColorButtonProps) {
  const { playPress } = useSound();
  const depth = useRef(new Animated.Value(0)).current;
  const inset = Math.max(8, Math.round(size * 0.06));
  const capSize = size - inset * 2;
  const capRadius = capSize / 2;
  const active = pressed || held;

  useEffect(() => {
    if (active) {
      Animated.timing(depth, {
        toValue: 1,
        duration: 55,
        useNativeDriver: true,
      }).start();
      return;
    }
    Animated.spring(depth, {
      toValue: 0,
      friction: 6,
      tension: 210,
      useNativeDriver: true,
    }).start();
  }, [active, depth]);

  const pressIn = () => {
    if (disabled) return;
    playPress();
    tapFeedback();
    onPressIn();
  };

  return (
    <Animated.View
      style={[
        styles.buttonWrap,
        {
          transform: [
            {
              translateX: shake.interpolate({
                inputRange: [-1, 1],
                outputRange: [-8, 8],
              }),
            },
          ],
        },
      ]}
    >
      <View style={[styles.socket, { width: size, height: size, borderRadius: size / 2 }]}>
        <LinearGradient
          pointerEvents="none"
          colors={['rgba(45, 42, 37, 0.22)', 'rgba(45, 42, 37, 0.03)', 'rgba(255, 255, 255, 0.55)']}
          locations={[0, 0.52, 1]}
          start={{ x: 0.5, y: 0 }}
          end={{ x: 0.5, y: 1 }}
          style={[styles.socketFill, { borderRadius: size / 2 }]}
        />
        <Animated.View
          style={[
            styles.capMotion,
            {
              width: capSize,
              height: capSize,
              borderRadius: capRadius,
              left: inset,
              top: inset,
              transform: [
                {
                  scale: depth.interpolate({
                    inputRange: [0, 1],
                    outputRange: [1, 0.95],
                  }),
                },
              ],
            },
          ]}
        >
          <View
            pointerEvents="none"
            style={[styles.capShadow, { borderRadius: capRadius, backgroundColor: color.hex }]}
          />
          <View style={[styles.capClip, { borderRadius: capRadius }]}>
            <View style={[styles.capSurface, { backgroundColor: color.hex }]} />
            <Animated.View
              pointerEvents="none"
              style={[
                styles.pressShade,
                {
                  borderRadius: capRadius,
                  opacity: depth.interpolate({
                    inputRange: [0, 1],
                    outputRange: [0, 0.2],
                  }),
                },
              ]}
            />
          </View>
        </Animated.View>
        <Pressable
          onPress={onPress}
          onPressIn={pressIn}
          onPressOut={onPressOut}
          disabled={disabled}
          accessibilityRole="button"
          accessibilityLabel={`${color.label}色按钮`}
          style={[styles.buttonTouchArea, { borderRadius: size / 2 }]}
        />
      </View>
    </Animated.View>
  );
}

interface ColorGameOverProps {
  correctCount: number;
  bestCount: number;
  reason: 'wrong' | 'timeout';
  answerColor: ColorToken;
  campaign?: boolean;
  onReplay: () => void;
  onExit: () => void;
}

function ColorGameOver({
  correctCount,
  bestCount,
  reason,
  answerColor,
  campaign,
  onReplay,
  onExit,
}: ColorGameOverProps) {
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
    <View style={styles.completionBody}>
      <Animated.View
        style={[
          styles.completionCard,
          {
            opacity: anim,
            transform: [
              {
                translateY: anim.interpolate({ inputRange: [0, 1], outputRange: [14, 0] }),
              },
              {
                scale: anim.interpolate({ inputRange: [0, 1], outputRange: [0.94, 1] }),
              },
            ],
          },
        ]}
      >
        <View style={styles.failureMark}>
          <Text style={styles.failureMarkText}>×</Text>
        </View>
        <Text style={styles.completionTitle}>
          {reason === 'timeout' ? '时间到了。' : '答错了。'}
        </Text>
        <Text style={styles.completionSub}>
          {reason === 'timeout' ? '2 秒内没有作答，本轮结束。' : '点到了错误的颜色，本轮结束。'}
        </Text>
        <Text style={styles.gameOverCount}>本轮连续答对 {correctCount} 题</Text>
        <Text style={styles.completionBest}>最佳 · 连续 {bestCount} 题</Text>
        <View style={styles.answerRow}>
          <View style={[styles.answerDot, { backgroundColor: answerColor.hex }]} />
          <Text style={styles.answerText}>正确答案：{answerColor.label}</Text>
        </View>
        {!campaign ? (
          <View style={styles.completionActions}>
            <ActionButton label="再来一轮" onPress={onReplay} />
            <ActionButton label="回到首页" variant="ghost" onPress={onExit} />
          </View>
        ) : null}
      </Animated.View>
    </View>
  );
}

/** 按钮数量越多，单键越小；2–6 个按钮都能均匀排布。 */
interface ButtonLayout {
  size: number;
  gap: number;
  columns: number;
}

function layoutForCount(count: number, availableWidth: number, compact: boolean): ButtonLayout {
  const columns = count === 2 ? 2 : count === 3 ? 3 : count === 4 ? 2 : 3;
  const baseSize =
    count === 2 ? 154 : count === 3 ? 112 : count === 4 ? 124 : count === 5 ? 102 : 94;
  const maxSize = Math.floor(baseSize * (compact ? 0.86 : 1));
  const gap = 14;
  const rawSize = Math.floor((availableWidth - gap * (columns - 1)) / columns);
  return {
    size: Math.max(58, Math.min(rawSize, maxSize)),
    gap,
    columns,
  };
}

export function ColorMatchGame({ onExit, campaign, onResult }: GameScreenProps) {
  const { width, height } = useWindowDimensions();
  const compact = height < 720;
  const { playPress, playSuccess } = useSound();

  const [level, setLevel] = useState(1);
  const [challenge, setChallenge] = useState<ColorChallenge>(() => getLevelChallenge(1));
  const [toast, setToast] = useState<{ id: number; text: string } | null>(null);
  const [bestCount, setBestCount] = useState(0);
  const [resolved, setResolved] = useState<number | null>(null);
  const [pressedIndex, setPressedIndex] = useState<number | null>(null);
  const [streak, setStreak] = useState(0);
  const [attempt, setAttempt] = useState(0);
  const [endReason, setEndReason] = useState<'wrong' | 'timeout' | null>(null);
  const [timeLeft, setTimeLeft] = useState(REACTION_MS);

  const availableWidth = Math.min(width - 48, 360);
  const buttonCount = challenge.buttons.length;
  const buttonLayout = layoutForCount(buttonCount, availableWidth, compact);
  const buttonRows = Math.ceil(buttonCount / buttonLayout.columns);
  const buttonBlockHeight =
    buttonRows * buttonLayout.size + Math.max(0, buttonRows - 1) * buttonLayout.gap;
  const toastBottom = buttonBlockHeight + 74;
  const reactionRatio = Math.max(0, Math.min(1, timeLeft / REACTION_MS));
  const reactionWidth = `${Math.round(reactionRatio * 100)}%` as `${number}%`;

  const bestCountRef = useRef(0);
  const campaignCorrectRef = useRef(0);
  const lastChallengeRef = useRef<ChallengeMemory>(challengeMemory(challenge));  const promptAnim = useRef(new Animated.Value(0)).current;
  const toastOpacity = useRef(new Animated.Value(0)).current;
  const shakeValues = useRef(
    Array.from({ length: 7 }, () => new Animated.Value(0)),
  ).current;
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const advanceTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const roundLockedRef = useRef(false);
  const roundStartedAtRef = useRef(Date.now());

  useEffect(() => {
    let active = true;
    loadColorRecord().then((record) => {
      if (!active) return;
      bestCountRef.current = record.bestCount;
      setBestCount(record.bestCount);
    });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    promptAnim.setValue(0);
    Animated.spring(promptAnim, {
      toValue: 1,
      friction: 8,
      tension: 90,
      useNativeDriver: true,
    }).start();
  }, [level, attempt, promptAnim]);

  // 判定完成后松开按压状态，正确键由 held 保持按下直到下一关。
  useEffect(() => {
    if (resolved !== null) setPressedIndex(null);
  }, [resolved]);

  useEffect(
    () => () => {
      if (toastTimer.current) clearTimeout(toastTimer.current);
      if (advanceTimer.current) clearTimeout(advanceTimer.current);
    },
    [],
  );

  const showToast = useCallback(
    (text: string) => {
      if (toastTimer.current) clearTimeout(toastTimer.current);
      setToast({ id: Date.now(), text });
      toastOpacity.stopAnimation();
      toastOpacity.setValue(0);
      Animated.timing(toastOpacity, {
        toValue: 1,
        duration: 180,
        useNativeDriver: true,
      }).start();
      toastTimer.current = setTimeout(() => {
        Animated.timing(toastOpacity, {
          toValue: 0,
          duration: 260,
          useNativeDriver: true,
        }).start(({ finished }) => {
          if (finished) setToast(null);
        });
      }, 1500);
    },
    [toastOpacity],
  );

  const finishRound = useCallback((reason: 'wrong' | 'timeout') => {
    if (roundLockedRef.current) return;
    roundLockedRef.current = true;
    setPressedIndex(null);
    setEndReason(reason);
    const correct = Math.max(0, level - 1);
    void recordRound({
      gameId: 'color-match',
      durationMs: Date.now() - roundStartedAtRef.current,
      outcome: campaign ? 'failed' : 'ended',
      score: correct,
      correct,
      errors: 1,
      maxCombo: correct,
      spec: '每题 2 秒',
      mode: campaign ? 'campaign' : 'solo',
    });
    if (campaign) onResult?.(false);
  }, [campaign, level, onResult]);

  useEffect(() => {
    roundLockedRef.current = endReason !== null || resolved !== null;
  }, [endReason, resolved]);

  const handleTimeout = useCallback(() => {
    if (roundLockedRef.current) return;
    playPress();
    finishRound('timeout');
  }, [finishRound, playPress]);

  // 每题 2 秒反应时间；答对、答错或超时都会停止计时。
  useEffect(() => {
    if (endReason !== null || resolved !== null) return;
    setTimeLeft(REACTION_MS);
    const startedAt = Date.now();
    const interval = setInterval(() => {
      const left = Math.max(0, REACTION_MS - (Date.now() - startedAt));
      setTimeLeft(left);
      if (left <= 0) {
        clearInterval(interval);
        handleTimeout();
      }
    }, 50);
    return () => clearInterval(interval);
  }, [challenge, endReason, handleTimeout, level, resolved]);

  const handlePress = useCallback(
    (index: number) => {
      if (resolved !== null || endReason !== null || roundLockedRef.current) return;

      if (index === challenge.answerIndex) {
        playSuccess();
        setResolved(index);

        if (campaign) {
          const nextCampaignCorrect = campaignCorrectRef.current + 1;
          campaignCorrectRef.current = nextCampaignCorrect;
          setStreak(nextCampaignCorrect);
          if (nextCampaignCorrect >= 10) {
            void recordRound({
              gameId: 'color-match',
              durationMs: Date.now() - roundStartedAtRef.current,
              outcome: 'passed',
              score: nextCampaignCorrect,
              correct: nextCampaignCorrect,
              maxCombo: nextCampaignCorrect,
              spec: '每题 2 秒',
              mode: 'campaign',
            });
            onResult?.(true);
            return;
          }
        } else {
          setStreak(level);
          const previousBest = bestCountRef.current;
          if (level > previousBest) {
            const nextRecord = mergeColorRecord({ bestCount: previousBest }, level);
            bestCountRef.current = nextRecord.bestCount;
            setBestCount(nextRecord.bestCount);
            void saveColorRecord(nextRecord);
            if (previousBest > 0) {
              showToast(`新的最佳 · 连续 ${level} 题`);
            }
          }
        }

        advanceTimer.current = setTimeout(() => {
          const nextLevel = level + 1;
          const nextChallenge = getLevelChallenge(
            nextLevel,
            Math.random,
            lastChallengeRef.current,
          );
          lastChallengeRef.current = challengeMemory(
            nextChallenge,
            lastChallengeRef.current,
          );
          setLevel(nextLevel);
          setChallenge(nextChallenge);
          setResolved(null);
          advanceTimer.current = null;
        }, 300);
        return;
      }

      warnFeedback();
      const shake = shakeValues[index];
      shake.stopAnimation();
      shake.setValue(0);
      Animated.sequence([
        Animated.timing(shake, { toValue: 1, duration: 55, useNativeDriver: true }),
        Animated.timing(shake, { toValue: -1, duration: 70, useNativeDriver: true }),
        Animated.timing(shake, { toValue: 0.55, duration: 60, useNativeDriver: true }),
        Animated.timing(shake, { toValue: 0, duration: 70, useNativeDriver: true }),
      ]).start();
      finishRound('wrong');
    },
    [
      campaign,
      challenge.answerIndex,
      endReason,
      finishRound,
      level,
      onResult,
      playSuccess,
      resolved,
      shakeValues,
      showToast,
    ],
  );

  const replay = useCallback(() => {
    if (advanceTimer.current) clearTimeout(advanceTimer.current);
    if (toastTimer.current) clearTimeout(toastTimer.current);
    const firstChallenge = getLevelChallenge(1);
    lastChallengeRef.current = challengeMemory(firstChallenge);
    setLevel(1);
    setChallenge(firstChallenge);
    setResolved(null);
    setPressedIndex(null);
    setStreak(0);
    setEndReason(null);
    roundLockedRef.current = false;
    roundStartedAtRef.current = Date.now();
    setAttempt((value) => value + 1);
    setToast(null);
    setTimeLeft(REACTION_MS);
  }, []);

  if (endReason !== null) {
    return (
      <Screen>
        <Header title="颜色反应" onBack={onExit} />
        <ColorGameOver
          correctCount={Math.max(0, level - 1)}
          bestCount={bestCount}
          reason={endReason}
          answerColor={challenge.prompt}
          campaign={campaign}
          onReplay={replay}
          onExit={onExit}
        />
      </Screen>
    );
  }

  return (
    <Screen>
      <Header title="颜色反应" onBack={onExit} />

      <View style={styles.body}>
        <View style={styles.progressRow}>
          <Text style={styles.levelText}>
            第 {level} 题 · 最佳 {bestCount} 题
          </Text>
          <View
            style={styles.streakPill}
            accessibilityLabel={`连续答对 ${streak} 题`}
          >
            <Text style={styles.streakLabel}>连对</Text>
            <Text style={styles.streakValue}>
              {streak}
              {campaign ? '/10' : ''}
            </Text>
          </View>
        </View>

        <View style={styles.stage}>
          <Animated.View
            style={{
              opacity: promptAnim,
              transform: [
                {
                  scale: promptAnim.interpolate({
                    inputRange: [0, 1],
                    outputRange: [0.9, 1],
                  }),
                },
              ],
            }}
          >
            <Text
              style={[
                styles.prompt,
                compact && styles.promptCompact,
                { color: challenge.promptColor.textHex },
              ]}
            >
              {challenge.prompt.label}
            </Text>
          </Animated.View>
          <Text style={styles.hint}>2 秒内点一下文字描述的颜色</Text>
          <View style={styles.reactionRow}>
            <View style={styles.reactionTrack}>
              <View
                style={[
                  styles.reactionFill,
                  {
                    width: reactionWidth,
                    backgroundColor: timeLeft <= 1000 ? colors.coral : colors.sage,
                  },
                ]}
              />
            </View>
            <Text
              style={[
                styles.reactionTime,
                timeLeft <= 1000 && styles.reactionTimeUrgent,
              ]}
            >
              {Math.ceil(timeLeft / 1000)}s
            </Text>
          </View>
        </View>

        <View
          style={[
            styles.buttons,
            { width: availableWidth, gap: buttonLayout.gap },
          ]}
        >
          {challenge.buttons.map((color, index) => (
            <PhysicalColorButton
              key={`${level}-${color.id}`}
              color={color}
              size={buttonLayout.size}
              pressed={pressedIndex === index}
              held={resolved === index}
              disabled={resolved !== null}
              shake={shakeValues[index]}
              onPress={() => handlePress(index)}
              onPressIn={() => setPressedIndex(index)}
              onPressOut={() => setPressedIndex(null)}
            />
          ))}
        </View>

        <Text style={styles.footnote}>无限题 · 每题 2 秒 · 点错或超时结束</Text>

        {toast ? (
          <Animated.View
            pointerEvents="none"
            style={[
              styles.toast,
              { bottom: toastBottom },
              {
                opacity: toastOpacity,
                transform: [
                  {
                    translateY: toastOpacity.interpolate({
                      inputRange: [0, 1],
                      outputRange: [6, 0],
                    }),
                  },
                ],
              },
            ]}
          >
            <Text style={styles.toastText}>{toast.text}</Text>
          </Animated.View>
        ) : null}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  body: {
    flex: 1,
    paddingHorizontal: 24,
  },
  progressRow: {
    marginTop: 6,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  levelText: {
    fontSize: 12.5,
    fontWeight: '500',
    letterSpacing: 1.2,
    color: colors.inkSoft,
  },
  streakPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: radii.pill,
    backgroundColor: 'rgba(45, 42, 37, 0.055)',
  },
  streakLabel: {
    fontSize: 9.5,
    letterSpacing: 1,
    color: colors.inkMuted,
  },
  streakValue: {
    fontSize: 11,
    fontWeight: '600',
    letterSpacing: 0.5,
    color: colors.inkSoft,
  },
  stage: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingBottom: 10,
  },
  prompt: {
    fontSize: 118,
    lineHeight: 138,
    fontWeight: '500',
    color: colors.ink,
    textAlign: 'center',
  },
  promptCompact: {
    fontSize: 98,
    lineHeight: 116,
  },
  hint: {
    marginTop: 8,
    fontSize: 12,
    letterSpacing: 0.6,
    color: colors.inkMuted,
  },
  reactionRow: {
    marginTop: 16,
    width: 190,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
  },
  reactionTrack: {
    flex: 1,
    height: 5,
    borderRadius: 999,
    backgroundColor: 'rgba(45, 42, 37, 0.1)',
    overflow: 'hidden',
  },
  reactionFill: {
    height: '100%',
    borderRadius: 999,
  },
  reactionTime: {
    width: 28,
    fontSize: 11,
    fontWeight: '500',
    letterSpacing: 0.4,
    color: colors.inkMuted,
    fontVariant: ['tabular-nums'],
  },
  reactionTimeUrgent: {
    color: colors.coral,
    fontWeight: '700',
  },
  buttons: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    alignContent: 'center',
    alignSelf: 'center',
    marginBottom: 6,
  },
  buttonWrap: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  socket: {
    backgroundColor: '#EAE3D8',
    borderWidth: 1,
    borderColor: 'rgba(45, 42, 37, 0.08)',
    overflow: 'hidden',
  },
  socketFill: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: 0,
    bottom: 0,
  },
  capMotion: {
    position: 'absolute',
  },
  capShadow: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: 0,
    bottom: 0,
    shadowColor: '#3F3024',
    shadowOffset: { width: 0, height: 7 },
    shadowOpacity: 0.42,
    shadowRadius: 10,
    elevation: 12,
  },
  capClip: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: 0,
    bottom: 0,
    overflow: 'hidden',
  },
  capSurface: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: 0,
    bottom: 0,
  },
  pressShade: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: 0,
    bottom: 0,
    backgroundColor: 'rgba(30, 20, 12, 1)',
  },
  buttonTouchArea: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: 0,
    bottom: 0,
  },
  footnote: {
    textAlign: 'center',
    marginTop: 12,
    marginBottom: 10,
    fontSize: 10.5,
    letterSpacing: 1,
    color: colors.inkMuted,
  },
  completionBody: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 24,
    paddingBottom: 24,
  },
  completionCard: {
    width: '100%',
    maxWidth: 320,
    alignItems: 'center',
    paddingVertical: 32,
    paddingHorizontal: 24,
    borderRadius: 28,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.line,
    shadowColor: '#8A7860',
    shadowOffset: { width: 0, height: 12 },
    shadowOpacity: 0.12,
    shadowRadius: 24,
    elevation: 6,
  },
  failureMark: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: 'rgba(224, 138, 114, 0.2)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  failureMarkText: {
    fontSize: 30,
    lineHeight: 36,
    color: colors.coral,
  },
  completionTitle: {
    marginTop: 16,
    fontSize: 24,
    fontWeight: '600',
    letterSpacing: 2,
    color: colors.ink,
  },
  completionSub: {
    marginTop: 10,
    fontSize: 12.5,
    lineHeight: 20,
    letterSpacing: 0.3,
    color: colors.inkSoft,
    textAlign: 'center',
  },
  completionBest: {
    marginTop: 8,
    fontSize: 10.5,
    letterSpacing: 1,
    color: colors.inkMuted,
  },
  gameOverCount: {
    marginTop: 14,
    fontSize: 22,
    fontWeight: '600',
    letterSpacing: 1,
    color: colors.ink,
  },
  answerRow: {
    marginTop: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },
  answerDot: {
    width: 13,
    height: 13,
    borderRadius: 7,
  },
  answerText: {
    fontSize: 11.5,
    letterSpacing: 0.4,
    color: colors.inkSoft,
  },
  completionActions: {
    marginTop: 26,
    flexDirection: 'row',
    gap: 10,
  },
  toast: {
    position: 'absolute',
    alignSelf: 'center',
    paddingHorizontal: 16,
    paddingVertical: 9,
    borderRadius: radii.pill,
    backgroundColor: colors.ink,
  },
  toastText: {
    fontSize: 11.5,
    letterSpacing: 0.6,
    color: colors.bg,
  },
});
