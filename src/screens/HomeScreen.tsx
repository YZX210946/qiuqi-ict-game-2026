import { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { Glyph } from '../components/Glyph';
import { LogoMark } from '../components/LogoMark';
import { Screen } from '../components/Screen';
import { GAMES } from '../games';
import type { GameMeta } from '../games/types';
import { greetingFor } from '../lib/format';
import { tapFeedback } from '../lib/haptics';
import { loadRounds } from '../lib/telemetry';
import { useRouter } from '../navigation/Router';
import { colors, radii } from '../theme';

function GameCard({ game, onPress }: { game: GameMeta; onPress: () => void }) {
  return (
    <Pressable
      onPress={() => {
        tapFeedback();
        onPress();
      }}
      accessibilityRole="button"
      accessibilityLabel={`${game.title}，${game.tagline}`}
      style={({ pressed }) => [
        styles.card,
        { backgroundColor: game.tint },
        pressed && styles.cardPressed,
      ]}
    >
      <Glyph name={game.glyph} size={50} />
      <View style={styles.cardBody}>
        <View style={styles.cardTitleRow}>
          <Text style={styles.cardTitle}>{game.title}</Text>
          <View style={styles.tag}>
            <Text style={styles.tagText}>{game.category}</Text>
          </View>
        </View>
        <Text style={styles.cardTagline} numberOfLines={2}>
          {game.tagline}
        </Text>
      </View>
    </Pressable>
  );
}

export function HomeScreen() {
  const router = useRouter();
  const greeting = greetingFor();
  const [gamesOpen, setGamesOpen] = useState(false);
  const [roundCount, setRoundCount] = useState<number | null>(null);

  useEffect(() => {
    let active = true;
    loadRounds().then((rounds) => {
      if (active) setRoundCount(rounds.length);
    });
    return () => {
      active = false;
    };
  }, []);

  return (
    <Screen edges={['top', 'bottom']}>
      <View pointerEvents="none" style={styles.glow} />
      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
        bounces={false}
      >
        <View style={styles.topbar}>
          <View style={styles.brand}>
            <LogoMark size={21} />
            <Text style={styles.brandName}>求其</Text>
          </View>
          <Pressable
            onPress={router.openSettings}
            accessibilityRole="button"
            accessibilityLabel="设置"
            hitSlop={10}
          >
            <Text style={styles.settingsLink}>设置</Text>
          </Pressable>
        </View>

        <View style={styles.intro}>
          <Text style={styles.greeting}>
            {greeting}，{'\n'}随便玩一会儿。
          </Text>
          <Text style={styles.introSub}>选一种方式，把大脑调成静音。</Text>
        </View>

        <View style={styles.modeList}>
          <Pressable
            onPress={() => {
              tapFeedback();
              router.openCampaign();
            }}
            accessibilityRole="button"
            accessibilityLabel="随机关卡，无限关卡，累计总通过数与连续通过数"
            style={({ pressed }) => [
              styles.modeCard,
              styles.campaignCard,
              pressed && styles.cardPressed,
            ]}
          >
            <View style={styles.campaignMark}>
              <Text style={styles.campaignMarkText}>∞</Text>
            </View>
            <View style={styles.modeBody}>
              <Text style={styles.modeTitle}>随机关卡</Text>
              <Text style={styles.modeTagline}>
                无限关卡 · 累计通过数与连续通过数
              </Text>
            </View>
            <Text style={styles.modeArrow}>→</Text>
          </Pressable>

          <Pressable
            onPress={() => {
              tapFeedback();
              setGamesOpen((open) => !open);
            }}
            accessibilityRole="button"
            accessibilityLabel={gamesOpen ? '收起游戏列表' : '选择游戏'}
            accessibilityState={{ expanded: gamesOpen }}
            style={({ pressed }) => [
              styles.modeCard,
              styles.selectCard,
              pressed && styles.cardPressed,
            ]}
          >
            <View style={styles.selectMark}>
              <View style={styles.selectLine} />
              <View style={styles.selectLine} />
              <View style={styles.selectLine} />
            </View>
            <View style={styles.modeBody}>
              <Text style={styles.modeTitle}>选择游戏</Text>
              <Text style={styles.modeTagline}>
                {gamesOpen ? '收起列表' : `展开全部 ${GAMES.length} 个小游戏`}
              </Text>
            </View>
            <Text style={styles.modeChevron}>{gamesOpen ? '−' : '+'}</Text>
          </Pressable>
        </View>

        <Pressable
          onPress={() => {
            tapFeedback();
            router.openAnalysis();
          }}
          accessibilityRole="button"
          accessibilityLabel="AI 分析，查看游戏数据并生成分析报告"
          style={({ pressed }) => [styles.analysisCard, pressed && styles.cardPressed]}
        >
          <View style={styles.analysisMark}>
            <Text style={styles.analysisMarkText}>✦</Text>
          </View>
          <View style={styles.modeBody}>
            <View style={styles.analysisTitleRow}>
              <Text style={styles.analysisTitle}>AI 分析</Text>
              <View style={styles.analysisTag}>
                <Text style={styles.analysisTagText}>NEW</Text>
              </View>
            </View>
            <Text style={styles.modeTagline} numberOfLines={1}>
              {roundCount && roundCount > 0
                ? `已记录 ${roundCount} 局，看看你的规律`
                : '玩几局后，生成一份简单分析'}
            </Text>
          </View>
          <Text style={styles.analysisArrow}>→</Text>
        </Pressable>

        {gamesOpen ? (
          <View style={styles.section}>
            <View style={styles.sectionHead}>
              <Text style={styles.sectionTitle}>全部游戏</Text>
              <Text style={styles.sectionCount}>
                {String(GAMES.length).padStart(2, '0')}
              </Text>
            </View>
            <View style={styles.cardList}>
              {GAMES.map((game) => (
                <GameCard
                  key={game.id}
                  game={game}
                  onPress={() => router.openGame(game.id)}
                />
              ))}
            </View>
          </View>
        ) : (
          <Text style={styles.collapsedHint}>点「选择游戏」展开全部小游戏</Text>
        )}

        <View style={styles.footer}>
          <Text style={styles.footerText}>慢一点，也没关系。</Text>
          <Text style={styles.footerVersion}>求其 v1.0.0</Text>
        </View>
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  glow: {
    position: 'absolute',
    top: -110,
    right: -90,
    width: 280,
    height: 280,
    borderRadius: 140,
    backgroundColor: 'rgba(224, 138, 114, 0.07)',
  },
  content: {
    paddingHorizontal: 24,
    paddingTop: 6,
    paddingBottom: 28,
  },
  topbar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    height: 36,
  },
  brand: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  brandName: {
    fontSize: 17,
    fontWeight: '600',
    letterSpacing: 3,
    color: colors.ink,
  },
  settingsLink: {
    fontSize: 12,
    letterSpacing: 1,
    color: colors.inkMuted,
  },
  intro: {
    marginTop: 40,
  },
  greeting: {
    fontSize: 27,
    lineHeight: 40,
    fontWeight: '500',
    letterSpacing: 0.6,
    color: colors.ink,
  },
  introSub: {
    marginTop: 12,
    fontSize: 13.5,
    lineHeight: 20,
    letterSpacing: 0.4,
    color: colors.inkSoft,
  },
  section: {
    marginTop: 40,
  },
  sectionHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 14,
    paddingHorizontal: 2,
  },
  sectionTitle: {
    fontSize: 12,
    fontWeight: '600',
    letterSpacing: 2,
    color: colors.inkSoft,
  },
  sectionCount: {
    fontSize: 10.5,
    letterSpacing: 1.5,
    color: colors.inkMuted,
  },
  cardList: {
    gap: 14,
  },
  card: {
    minHeight: 96,
    borderRadius: radii.lg + 2,
    paddingVertical: 18,
    paddingHorizontal: 18,
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.55)',
    shadowColor: '#8A7860',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.07,
    shadowRadius: 20,
    elevation: 2,
  },
  cardPressed: {
    opacity: 0.82,
    transform: [{ scale: 0.99 }],
  },
  cardBody: {
    flex: 1,
    marginLeft: 14,
  },
  cardTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  cardTitle: {
    fontSize: 18,
    fontWeight: '600',
    letterSpacing: 0.4,
    color: colors.ink,
  },
  tag: {
    marginLeft: 8,
    paddingHorizontal: 7,
    paddingVertical: 2.5,
    borderRadius: radii.pill,
    backgroundColor: 'rgba(255, 255, 255, 0.65)',
  },
  tagText: {
    fontSize: 9.5,
    letterSpacing: 1,
    color: colors.inkSoft,
  },
  cardTagline: {
    marginTop: 5,
    fontSize: 12,
    lineHeight: 17,
    letterSpacing: 0.2,
    color: colors.inkSoft,
  },
  modeList: {
    marginTop: 38,
    gap: 14,
  },
  modeCard: {
    minHeight: 104,
    borderRadius: radii.lg + 2,
    paddingVertical: 20,
    paddingHorizontal: 20,
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    shadowColor: '#8A7860',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.07,
    shadowRadius: 20,
    elevation: 2,
  },
  campaignCard: {
    backgroundColor: colors.sageTint,
    borderColor: 'rgba(125, 155, 135, 0.26)',
  },
  selectCard: {
    backgroundColor: colors.surface,
    borderColor: colors.line,
  },
  campaignMark: {
    width: 56,
    height: 56,
    borderRadius: 28,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255, 253, 249, 0.7)',
  },
  campaignMarkText: {
    fontSize: 21,
    fontWeight: '600',
    letterSpacing: 0.5,
    color: colors.sage,
    fontVariant: ['tabular-nums'],
  },
  selectMark: {
    width: 56,
    height: 56,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    backgroundColor: colors.bgSoft,
  },
  selectLine: {
    width: 24,
    height: 2,
    borderRadius: 1,
    backgroundColor: colors.inkMuted,
  },
  modeBody: {
    flex: 1,
    marginLeft: 16,
  },
  modeTitle: {
    fontSize: 19,
    fontWeight: '600',
    letterSpacing: 0.5,
    color: colors.ink,
  },
  modeTagline: {
    marginTop: 6,
    fontSize: 12,
    lineHeight: 18,
    letterSpacing: 0.2,
    color: colors.inkSoft,
  },
  modeArrow: {
    marginLeft: 12,
    fontSize: 21,
    lineHeight: 24,
    color: colors.sage,
  },
  modeChevron: {
    marginLeft: 14,
    width: 20,
    textAlign: 'center',
    fontSize: 22,
    lineHeight: 24,
    fontWeight: '300',
    color: colors.inkMuted,
  },
  analysisCard: {
    marginTop: 14,
    minHeight: 78,
    borderRadius: radii.lg + 2,
    paddingVertical: 15,
    paddingHorizontal: 18,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.skyTint,
    borderWidth: 1,
    borderColor: 'rgba(143, 174, 198, 0.28)',
    shadowColor: '#8A7860',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.06,
    shadowRadius: 16,
    elevation: 2,
  },
  analysisMark: {
    width: 46,
    height: 46,
    borderRadius: 23,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255, 253, 249, 0.72)',
  },
  analysisMarkText: {
    fontSize: 19,
    lineHeight: 22,
    color: colors.sky,
  },
  analysisTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  analysisTitle: {
    fontSize: 16.5,
    fontWeight: '600',
    letterSpacing: 0.5,
    color: colors.ink,
  },
  analysisTag: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: radii.pill,
    backgroundColor: 'rgba(255, 253, 249, 0.72)',
  },
  analysisTagText: {
    fontSize: 8,
    letterSpacing: 1,
    color: colors.sky,
  },
  analysisArrow: {
    marginLeft: 12,
    fontSize: 19,
    lineHeight: 22,
    color: colors.sky,
  },
  collapsedHint: {
    marginTop: 18,
    textAlign: 'center',
    fontSize: 10.5,
    letterSpacing: 0.6,
    color: colors.inkMuted,
  },
  footer: {
    marginTop: 44,
    alignItems: 'center',
  },
  footerText: {
    fontSize: 11.5,
    letterSpacing: 2,
    color: colors.inkMuted,
  },
  footerVersion: {
    marginTop: 8,
    fontSize: 9.5,
    letterSpacing: 1.5,
    color: 'rgba(158, 151, 139, 0.7)',
  },
});
