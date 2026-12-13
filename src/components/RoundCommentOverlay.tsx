import { useCallback, useEffect, useRef, useState } from 'react';
import { Animated, Easing, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { gameTitle } from '../games/catalog';
import { buildLocalRoundComment, recentContextFor } from '../lib/analysis/report';
import {
  isAiConfigured,
  loadAiConfig,
  loadRoundCommentEnabled,
} from '../lib/ai/config';
import { generateAiRoundComment } from '../lib/ai/generate';
import { tapFeedback } from '../lib/haptics';
import type { RoundRecord } from '../lib/rounds';
import { loadRounds, subscribeRounds } from '../lib/telemetry';
import { useRouter } from '../navigation/Router';
import { colors, radii } from '../theme';

interface CommentState {
  id: number;
  title: string;
  text: string;
  source: 'local' | 'ai';
}

const AUTO_HIDE_MS = 16_000;

/**
 * 每局结束后的即时点评。
 *
 * 先立刻显示本地生成的短评，配置了 AI 时再替换成模型生成的一句话。
 * 挂载在路由外层，因此所有游戏（含随机关卡）都会自动出现，不需要逐个改结算页。
 */
export function RoundCommentOverlay() {
  const insets = useSafeAreaInsets();
  const { route } = useRouter();
  const [comment, setComment] = useState<CommentState | null>(null);
  const sequence = useRef(0);
  const hideTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const progress = useRef(new Animated.Value(0)).current;

  const clearTimer = useCallback(() => {
    if (hideTimer.current) {
      clearTimeout(hideTimer.current);
      hideTimer.current = null;
    }
  }, []);

  const hide = useCallback(() => {
    clearTimer();
    Animated.timing(progress, {
      toValue: 0,
      duration: 220,
      easing: Easing.in(Easing.cubic),
      useNativeDriver: true,
    }).start(({ finished }) => {
      if (finished) setComment(null);
    });
  }, [clearTimer, progress]);

  const scheduleHide = useCallback(() => {
    clearTimer();
    hideTimer.current = setTimeout(hide, AUTO_HIDE_MS);
  }, [clearTimer, hide]);

  const show = useCallback(
    (next: CommentState) => {
      setComment(next);
      progress.setValue(0);
      Animated.timing(progress, {
        toValue: 1,
        duration: 260,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }).start();
      scheduleHide();
    },
    [progress, scheduleHide],
  );

  useEffect(() => {
    const unsubscribe = subscribeRounds((record: RoundRecord) => {
      const id = ++sequence.current;

      void (async () => {
        try {
          const enabled = await loadRoundCommentEnabled();
          if (!enabled || id !== sequence.current) return;

          const [config, rounds] = await Promise.all([loadAiConfig(), loadRounds()]);
          if (id !== sequence.current) return;

          const alreadyStored = rounds.some(
            (item) => item.at === record.at && item.gameId === record.gameId,
          );
          const list = alreadyStored ? rounds : [...rounds, record];
          const stats = recentContextFor(list, record.gameId);
          const context = {
            title: gameTitle(record.gameId),
            recentPlays: stats.plays,
            recentPassRate: stats.passRate,
          };

          show({
            id,
            title: context.title,
            text: buildLocalRoundComment(record, context),
            source: 'local',
          });

          if (!isAiConfigured(config)) return;
          try {
            const aiComment = await generateAiRoundComment(record, context, config);
            if (id !== sequence.current) return;
            setComment((previous) =>
              previous && previous.id === id
                ? { ...previous, text: aiComment, source: 'ai' }
                : previous,
            );
            scheduleHide();
          } catch {
            // AI 失败时保留本地短评，不打扰玩家。
          }
        } catch {
          // 读取配置或记录失败时安静跳过。
        }
      })();
    });

    return () => {
      unsubscribe();
      clearTimer();
    };
  }, [clearTimer, scheduleHide, show]);

  const onGameScreen = route.name === 'game' || route.name === 'campaign';
  if (!comment || !onGameScreen) return null;

  return (
    <View pointerEvents="box-none" style={styles.overlay}>
      <Animated.View
        style={[
          styles.card,
          {
            marginBottom: insets.bottom + 62,
            opacity: progress,
            transform: [
              {
                translateY: progress.interpolate({
                  inputRange: [0, 1],
                  outputRange: [12, 0],
                }),
              },
            ],
          },
        ]}
      >
        <View style={styles.head}>
          <Text style={styles.label}>
            {comment.source === 'ai' ? 'AI 点评' : '小提示'}
          </Text>
          <Text style={styles.game}>{comment.title}</Text>
          <Pressable
            onPress={() => {
              tapFeedback();
              hide();
            }}
            accessibilityRole="button"
            accessibilityLabel="关闭点评"
            hitSlop={10}
            style={({ pressed }) => pressed && styles.pressed}
          >
            <Text style={styles.close}>×</Text>
          </Pressable>
        </View>
        <Text style={styles.text}>{comment.text}</Text>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  overlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    justifyContent: 'flex-end',
    alignItems: 'center',
    zIndex: 40,
  },
  card: {
    width: '100%',
    maxWidth: 460,
    marginHorizontal: 16,
    paddingHorizontal: 16,
    paddingVertical: 13,
    borderRadius: radii.md,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.lineStrong,
    shadowColor: '#8A7860',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.16,
    shadowRadius: 18,
    elevation: 6,
  },
  head: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  label: {
    fontSize: 10,
    fontWeight: '600',
    letterSpacing: 1.4,
    color: colors.coral,
  },
  game: {
    flex: 1,
    marginLeft: 8,
    fontSize: 10.5,
    letterSpacing: 0.4,
    color: colors.inkMuted,
  },
  close: {
    width: 18,
    textAlign: 'center',
    fontSize: 18,
    lineHeight: 20,
    color: colors.inkMuted,
  },
  text: {
    marginTop: 7,
    fontSize: 13,
    lineHeight: 20,
    letterSpacing: 0.2,
    color: colors.ink,
  },
  pressed: {
    opacity: 0.6,
  },
});
