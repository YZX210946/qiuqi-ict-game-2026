import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { ActionButton } from '../components/ActionButton';
import { Glyph } from '../components/Glyph';
import { Header } from '../components/Header';
import { Screen } from '../components/Screen';
import type { GameMeta } from '../games/types';
import { getTutorial } from '../games/tutorials';
import { colors, radii } from '../theme';
import { TutorialDemoCard } from './TutorialDemoCard';

interface GameTutorialScreenProps {
  game: GameMeta;
  /** 跳过或读完最后一步后调用。 */
  onFinish: () => void;
  /** intro：首次进入；help：游戏内重新查看。 */
  mode?: 'intro' | 'help';
}

export function GameTutorialScreen({ game, onFinish, mode = 'intro' }: GameTutorialScreenProps) {
  const pages = getTutorial(game.id);
  const [step, setStep] = useState(0);
  const page = pages[Math.min(step, pages.length - 1)];
  const isLast = step >= pages.length - 1;
  const isIntro = mode === 'intro';

  return (
    <Screen>
      <Header
        title="新手引导"
        right={
          <Pressable
            onPress={onFinish}
            accessibilityRole="button"
            accessibilityLabel={isIntro ? '跳过新手引导' : '关闭新手指引'}
            hitSlop={8}
          >
            <Text style={styles.skip}>{isIntro ? '跳过' : '关闭'}</Text>
          </Pressable>
        }
      />

      <View style={styles.body}>
        <ScrollView
          style={styles.scroll}
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
        >
          <View style={[styles.hero, { backgroundColor: game.tint }]}>
            <Glyph name={game.glyph} size={62} />
            <Text style={styles.gameTitle}>{game.title}</Text>
            <Text style={styles.tagline}>{game.tagline}</Text>
          </View>

          <View style={styles.card}>
            <Text style={styles.stepLabel}>
              {step + 1} / {pages.length}
            </Text>
            <Text style={styles.pageTitle}>{page.title}</Text>
            <Text style={styles.pageBody}>{page.body}</Text>

            {page.demo ? <TutorialDemoCard demo={page.demo} /> : null}

            <View style={styles.dots}>
              {pages.map((_, index) => (
                <View
                  key={index}
                  style={[styles.dot, index === step && styles.dotActive]}
                />
              ))}
            </View>
          </View>
        </ScrollView>

        <View style={styles.actions}>
          {step > 0 ? (
            <ActionButton
              label="上一步"
              variant="ghost"
              onPress={() => setStep((value) => Math.max(0, value - 1))}
            />
          ) : null}
          <ActionButton
            label={isLast ? (isIntro ? '开始游戏' : '返回游戏') : '下一步'}
            onPress={() => {
              if (isLast) onFinish();
              else setStep((value) => value + 1);
            }}
          />
        </View>
        <Text style={styles.footerTip}>
          {isIntro ? '首次进入会看到引导，之后不再重复。' : '看完后点「关闭」即可返回游戏。'}
        </Text>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  skip: {
    fontSize: 12,
    letterSpacing: 1,
    color: colors.inkMuted,
  },
  body: {
    flex: 1,
    paddingHorizontal: 24,
    paddingBottom: 20,
  },
  scroll: {
    flex: 1,
  },
  scrollContent: {
    paddingTop: 8,
    paddingBottom: 6,
  },
  hero: {
    borderRadius: radii.xl,
    paddingVertical: 24,
    paddingHorizontal: 20,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.55)',
  },
  gameTitle: {
    marginTop: 12,
    fontSize: 21,
    fontWeight: '600',
    letterSpacing: 1,
    color: colors.ink,
  },
  tagline: {
    marginTop: 6,
    fontSize: 11.5,
    lineHeight: 17,
    textAlign: 'center',
    color: colors.inkSoft,
  },
  card: {
    marginTop: 16,
    borderRadius: radii.xl,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.line,
    paddingVertical: 22,
    paddingHorizontal: 22,
    minHeight: 172,
  },
  stepLabel: {
    fontSize: 9.5,
    letterSpacing: 2,
    color: colors.inkMuted,
  },
  pageTitle: {
    marginTop: 12,
    fontSize: 20,
    fontWeight: '600',
    letterSpacing: 0.6,
    color: colors.ink,
  },
  pageBody: {
    marginTop: 10,
    fontSize: 13.5,
    lineHeight: 23,
    letterSpacing: 0.2,
    color: colors.inkSoft,
  },
  dots: {
    marginTop: 20,
    flexDirection: 'row',
    gap: 6,
  },
  dot: {
    width: 5,
    height: 5,
    borderRadius: 2.5,
    backgroundColor: 'rgba(45, 42, 37, 0.16)',
  },
  dotActive: {
    width: 16,
    borderRadius: 2.5,
    backgroundColor: colors.ink,
  },
  actions: {
    marginTop: 18,
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 10,
  },
  footerTip: {
    marginTop: 14,
    textAlign: 'center',
    fontSize: 10,
    letterSpacing: 0.6,
    color: colors.inkMuted,
  },
});
