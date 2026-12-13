import { useCallback, useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ActionButton } from '../components/ActionButton';
import { Glyph } from '../components/Glyph';
import { Header } from '../components/Header';
import { Screen } from '../components/Screen';
import { GAMES, getGame } from '../games';
import { CAMPAIGN_MIN_GAMES, pickCampaignGame } from '../games/campaign';
import type { GameMeta } from '../games/types';
import { useRouter } from '../navigation/Router';
import { GameTutorialScreen } from './GameTutorialScreen';
import { colors, radii } from '../theme';

type Phase = 'setup' | 'intro' | 'playing' | 'level-result' | 'final';
type LevelResult = 'passed' | 'failed';

function CampaignStats({
  total,
  streak,
  best,
}: {
  total: number;
  streak: number;
  best: number;
}) {
  return (
    <View style={styles.statsRow}>
      <View style={styles.stat}>
        <Text style={styles.statValue}>{total}</Text>
        <Text style={styles.statLabel}>总通过</Text>
      </View>
      <View style={styles.statDivider} />
      <View style={styles.stat}>
        <Text style={styles.statValue}>{streak}</Text>
        <Text style={styles.statLabel}>当前连续</Text>
      </View>
      <View style={styles.statDivider} />
      <View style={styles.stat}>
        <Text style={styles.statValue}>{best}</Text>
        <Text style={styles.statLabel}>最长连续</Text>
      </View>
    </View>
  );
}

function campaignRuleFor(gameId: string): string | null {
  if (gameId === 'color-match') return '本关需连续答对 10 题';
  if (gameId === 'whack-a-mole') return '本关需在 30 秒内至少抓到 1 只地鼠';
  return null;
}

function SetupScreen({
  included,
  onToggle,
  onStart,
  onExit,
}: {
  included: ReadonlySet<string>;
  onToggle: (gameId: string) => void;
  onStart: () => void;
  onExit: () => void;
}) {
  return (
    <Screen>
      <Header title="随机关卡" onBack={onExit} />
      <ScrollView
        contentContainerStyle={styles.setupContent}
        showsVerticalScrollIndicator={false}
        bounces={false}
      >
        <Text style={styles.setupTitle}>先挑想玩的游戏</Text>
        <Text style={styles.setupText}>
          关卡没有上限，会从保留的游戏里持续随机抽取，相邻两关不会来自同一个游戏，直到你点「结束闯关」。至少保留 {CAMPAIGN_MIN_GAMES} 个游戏。
        </Text>
        <Text style={styles.setupCount}>
          已保留 {included.size} / {GAMES.length}
        </Text>
        <View style={styles.gameGrid}>
          {GAMES.map((game) => {
            const active = included.has(game.id);
            const locked = active && included.size <= CAMPAIGN_MIN_GAMES;
            return (
              <Pressable
                key={game.id}
                onPress={() => onToggle(game.id)}
                disabled={locked}
                accessibilityRole="checkbox"
                accessibilityState={{ checked: active, disabled: locked }}
                accessibilityLabel={`${game.title}${active ? '，已保留' : '，已排除'}`}
                style={({ pressed }) => [
                  styles.gameChoice,
                  active && styles.gameChoiceActive,
                  !active && styles.gameChoiceExcluded,
                  locked && styles.gameChoiceLocked,
                  pressed && !locked && styles.gameChoicePressed,
                ]}
              >
                <Glyph name={game.glyph} size={28} />
                <Text
                  style={[
                    styles.gameChoiceTitle,
                    !active && styles.gameChoiceTitleExcluded,
                  ]}
                  numberOfLines={1}
                >
                  {game.title}
                </Text>
                <View style={[styles.check, active && styles.checkOn]}>
                  <Text style={[styles.checkText, active && styles.checkTextOn]}>
                    {active ? '✓' : '+'}
                  </Text>
                </View>
              </Pressable>
            );
          })}
        </View>
        <View style={styles.setupAction}>
          <ActionButton label="开始挑战" onPress={onStart} />
        </View>
      </ScrollView>
    </Screen>
  );
}

function HeaderActions({
  onEnd,
  onHelp,
}: {
  onEnd: () => void;
  onHelp?: () => void;
}) {
  return (
    <View style={styles.headerActions}>
      <Pressable
        onPress={onEnd}
        accessibilityRole="button"
        accessibilityLabel="结束闯关"
        hitSlop={8}
      >
        <Text style={styles.endLink}>结束</Text>
      </Pressable>
      {onHelp ? (
        <Pressable
          onPress={onHelp}
          accessibilityRole="button"
          accessibilityLabel="查看本关玩法"
          hitSlop={8}
        >
          <Text style={styles.helpLink}>?</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

function HelpButton({
  bottom,
  onPress,
}: {
  bottom: number;
  onPress: () => void;
}) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel="查看本关玩法"
      hitSlop={6}
      style={({ pressed }) => [
        styles.helpButton,
        { bottom },
        pressed && styles.helpButtonPressed,
      ]}
    >
      <Text style={styles.helpButtonText}>?</Text>
    </Pressable>
  );
}

function AbandonButton({
  top,
  onPress,
}: {
  top: number;
  onPress: () => void;
}) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel="放弃本关"
      hitSlop={6}
      style={({ pressed }) => [
        styles.abandonButton,
        { top },
        pressed && styles.helpButtonPressed,
      ]}
    >
      <Text style={styles.abandonButtonText}>放弃本关</Text>
    </Pressable>
  );
}

function CampaignResultBar({
  index,
  passed,
  total,
  streak,
  bottom,
  onNext,
  onEnd,
}: {
  index: number;
  passed: boolean;
  total: number;
  streak: number;
  bottom: number;
  onNext: () => void;
  onEnd: () => void;
}) {
  return (
    <View style={[styles.resultBar, { paddingBottom: bottom }]}>
      <View style={styles.resultBarInfo}>
        <Text style={styles.resultBarTitle}>
          第 {index + 1} 关{passed ? '通过' : '失败'}
        </Text>
        <Text style={styles.resultBarSub}>
          总通过 {total} 关 · 连续 {streak} 关
        </Text>
      </View>
      <Pressable
        onPress={onNext}
        accessibilityRole="button"
        accessibilityLabel="继续下一关"
        style={({ pressed }) => [styles.resultBarNext, pressed && styles.helpButtonPressed]}
      >
        <Text style={styles.resultBarNextText}>下一关</Text>
      </Pressable>
      <Pressable
        onPress={onEnd}
        accessibilityRole="button"
        accessibilityLabel="结束闯关"
        style={({ pressed }) => [styles.resultBarEnd, pressed && styles.helpButtonPressed]}
      >
        <Text style={styles.resultBarEndText}>结束</Text>
      </Pressable>
    </View>
  );
}

function LevelIntro({
  game,
  index,
  total,
  streak,
  best,
  onStart,
  onHelp,
  onEnd,
  onExit,
}: {
  game: GameMeta;
  index: number;
  total: number;
  streak: number;
  best: number;
  onStart: () => void;
  onHelp: () => void;
  onEnd: () => void;
  onExit: () => void;
}) {
  return (
    <Screen>
      <Header
        title="随机关卡"
        onBack={onExit}
        right={<HeaderActions onEnd={onEnd} onHelp={onHelp} />}
      />
      <View style={styles.centerBody}>
        <Text style={styles.kicker}>第 {index + 1} 关</Text>
        <CampaignStats total={total} streak={streak} best={best} />
        <View style={[styles.gameCard, { backgroundColor: game.tint }]}>
          <Glyph name={game.glyph} size={64} />
          <Text style={styles.gameTitle}>{game.title}</Text>
          <Text style={styles.gameTagline}>{game.tagline}</Text>
        </View>
        <Text style={styles.randomNote}>本关游戏与规格均为随机生成</Text>
        {campaignRuleFor(game.id) ? (
          <Text style={styles.ruleNote}>{campaignRuleFor(game.id)}</Text>
        ) : null}
        <ActionButton label={`开始第 ${index + 1} 关`} onPress={onStart} />
      </View>
    </Screen>
  );
}

function LevelResultScreen({
  index,
  passed,
  total,
  streak,
  best,
  onNext,
  onEnd,
  onExit,
}: {
  index: number;
  passed: boolean;
  total: number;
  streak: number;
  best: number;
  onNext: () => void;
  onEnd: () => void;
  onExit: () => void;
}) {
  return (
    <Screen>
      <Header
        title="随机关卡"
        onBack={onExit}
        right={<HeaderActions onEnd={onEnd} />}
      />
      <View style={styles.centerBody}>
        <Text style={styles.kicker}>
          第 {index + 1} 关{passed ? '通过' : '失败'}
        </Text>
        <CampaignStats total={total} streak={streak} best={best} />
        <View style={[styles.resultMark, !passed && styles.resultMarkFailed]}>
          <Text style={[styles.resultMarkText, !passed && styles.resultMarkTextFailed]}>
            {passed ? '✓' : '×'}
          </Text>
        </View>
        <Text style={styles.resultTitle}>
          {passed ? '这一关过了。' : '这一关失败了。'}
        </Text>
        <Text style={styles.resultText}>
          {passed
            ? '可以继续下一关，也可以随时结束闯关。'
            : '可以继续挑战后面的关卡，结束后会按总通过数和连续通过数结算。'}
        </Text>
        <View style={styles.actions}>
          <ActionButton label={passed ? '下一关' : '继续下一关'} onPress={onNext} />
          <ActionButton label="结束闯关" variant="ghost" onPress={onEnd} />
        </View>
      </View>
    </Screen>
  );
}

function FinalScreen({
  attempts,
  total,
  streak,
  best,
  onRestart,
  onExit,
}: {
  attempts: number;
  total: number;
  streak: number;
  best: number;
  onRestart: () => void;
  onExit: () => void;
}) {
  return (
    <Screen>
      <Header title="随机关卡" onBack={onExit} />
      <View style={styles.centerBody}>
        <Text style={styles.kicker}>本轮结束</Text>
        <CampaignStats total={total} streak={streak} best={best} />
        <View style={styles.finalMark}>
          <Text style={styles.finalMarkText}>∞</Text>
        </View>
        <Text style={styles.resultTitle}>这次到这里。</Text>
        <Text style={styles.resultText}>
          {attempts > 0
            ? `共进行 ${attempts} 关，总通过 ${total} 关，最长连续通过 ${best} 关。`
            : '还没有开始挑战，随时可以再来。'}
        </Text>
        <View style={styles.actions}>
          <ActionButton label="再来一组" onPress={onRestart} />
          <ActionButton label="回到首页" variant="ghost" onPress={onExit} />
        </View>
      </View>
    </Screen>
  );
}

export function CampaignScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [included, setIncluded] = useState<Set<string>>(
    () => new Set(GAMES.map((game) => game.id)),
  );
  const [currentGameId, setCurrentGameId] = useState<string | null>(null);
  const [results, setResults] = useState<LevelResult[]>([]);
  const [index, setIndex] = useState(0);
  const [streak, setStreak] = useState(0);
  const [bestStreak, setBestStreak] = useState(0);
  const [phase, setPhase] = useState<Phase>('setup');
  const [pendingResult, setPendingResult] = useState<boolean | null>(null);
  const [helpOpen, setHelpOpen] = useState(false);

  const includedIds = useMemo(
    () => GAMES.map((game) => game.id).filter((id) => included.has(id)),
    [included],
  );
  const currentGame = useMemo(
    () => getGame(currentGameId ?? '') ?? GAMES[0],
    [currentGameId],
  );
  const totalPassed = useMemo(
    () => results.filter((result) => result === 'passed').length,
    [results],
  );

  const toggleGame = useCallback((gameId: string) => {
    setIncluded((current) => {
      const next = new Set(current);
      if (next.has(gameId)) {
        if (next.size <= CAMPAIGN_MIN_GAMES) return current;
        next.delete(gameId);
      } else {
        next.add(gameId);
      }
      return next;
    });
  }, []);

  const startCampaign = useCallback(() => {
    setCurrentGameId(pickCampaignGame(includedIds, null));
    setResults([]);
    setIndex(0);
    setStreak(0);
    setBestStreak(0);
    setPhase('intro');
    setPendingResult(null);
    setHelpOpen(false);
  }, [includedIds]);

  const restart = useCallback(() => {
    setCurrentGameId(null);
    setResults([]);
    setIndex(0);
    setStreak(0);
    setBestStreak(0);
    setPhase('setup');
    setPendingResult(null);
    setHelpOpen(false);
  }, []);

  const endCampaign = useCallback(() => {
    setHelpOpen(false);
    setPendingResult(null);
    setPhase('final');
  }, []);

  const commitResult = useCallback(
    (passed: boolean) => {
      setResults((current) => {
        const next = [...current];
        next[index] = passed ? 'passed' : 'failed';
        return next;
      });
      const nextStreak = passed ? streak + 1 : 0;
      setStreak(nextStreak);
      if (nextStreak > bestStreak) setBestStreak(nextStreak);
    },
    [bestStreak, index, streak],
  );

  const handleResult = useCallback(
    (passed: boolean) => {
      if (pendingResult !== null) return;
      commitResult(passed);
      setPendingResult(passed);
      setHelpOpen(false);
    },
    [commitResult, pendingResult],
  );

  const abandonLevel = useCallback(() => {
    if (pendingResult !== null) return;
    commitResult(false);
    setPendingResult(null);
    setHelpOpen(false);
    setPhase('level-result');
  }, [commitResult, pendingResult]);

  const next = useCallback(() => {
    setPendingResult(null);
    setCurrentGameId(pickCampaignGame(includedIds, currentGameId));
    setIndex((current) => current + 1);
    setPhase('intro');
    setHelpOpen(false);
  }, [currentGameId, includedIds]);

  const helpOverlay = helpOpen ? (
    <View style={styles.helpOverlay}>
      <GameTutorialScreen
        game={currentGame}
        mode="help"
        onFinish={() => setHelpOpen(false)}
      />
    </View>
  ) : null;

  if (phase === 'setup') {
    return (
      <SetupScreen
        included={included}
        onToggle={toggleGame}
        onStart={startCampaign}
        onExit={router.goHome}
      />
    );
  }

  if (phase === 'playing') {
    const GameScreen = currentGame.Screen;
    const resultPending = pendingResult !== null;
    const gameHandlesAbandon =
      currentGame.id !== 'color-match' && currentGame.id !== 'whack-a-mole';
    return (
      <View style={styles.fill}>
        <View
          style={[
            styles.fill,
            { paddingBottom: insets.bottom + (resultPending ? 100 : 50) },
          ]}
          pointerEvents={
            resultPending && !gameHandlesAbandon ? 'none' : 'auto'
          }
        >
          <GameScreen
            key={`${index}-${currentGame.id}`}
            onExit={router.goHome}
            campaign
            onResult={handleResult}
          />
        </View>
        {resultPending ? (
          <CampaignResultBar
            index={index}
            passed={pendingResult === true}
            total={totalPassed}
            streak={streak}
            bottom={insets.bottom + 8}
            onNext={next}
            onEnd={endCampaign}
          />
        ) : helpOpen ? (
          helpOverlay
        ) : (
          <>
            {!gameHandlesAbandon ? (
              <AbandonButton
                top={insets.top + 16}
                onPress={abandonLevel}
              />
            ) : null}
            <HelpButton bottom={insets.bottom + 6} onPress={() => setHelpOpen(true)} />
          </>
        )}
      </View>
    );
  }

  if (phase === 'intro') {
    return (
      <View style={styles.fill}>
        <LevelIntro
          game={currentGame}
          index={index}
          total={totalPassed}
          streak={streak}
          best={bestStreak}
          onStart={() => {
            setHelpOpen(false);
            setPhase('playing');
          }}
          onHelp={() => setHelpOpen(true)}
          onEnd={endCampaign}
          onExit={router.goHome}
        />
        {helpOverlay}
      </View>
    );
  }

  if (phase === 'level-result') {
    return (
      <LevelResultScreen
        index={index}
        passed={results[index] === 'passed'}
        total={totalPassed}
        streak={streak}
        best={bestStreak}
        onNext={next}
        onEnd={endCampaign}
        onExit={router.goHome}
      />
    );
  }

  return (
    <FinalScreen
      attempts={results.length}
      total={totalPassed}
      streak={streak}
      best={bestStreak}
      onRestart={restart}
      onExit={router.goHome}
    />
  );
}

const styles = StyleSheet.create({
  fill: {
    flex: 1,
  },
  setupContent: {
    paddingHorizontal: 24,
    paddingTop: 18,
    paddingBottom: 32,
  },
  setupTitle: {
    fontSize: 26,
    fontWeight: '600',
    letterSpacing: 0.6,
    color: colors.ink,
  },
  setupText: {
    marginTop: 10,
    fontSize: 12.5,
    lineHeight: 20,
    letterSpacing: 0.2,
    color: colors.inkSoft,
  },
  setupCount: {
    marginTop: 16,
    fontSize: 10.5,
    letterSpacing: 1,
    color: colors.inkMuted,
  },
  gameGrid: {
    marginTop: 12,
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    rowGap: 10,
  },
  gameChoice: {
    width: '48.4%',
    minHeight: 76,
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.surface,
    paddingVertical: 12,
    paddingHorizontal: 12,
    justifyContent: 'center',
    alignItems: 'flex-start',
  },
  gameChoiceActive: {
    backgroundColor: colors.sageTint,
    borderColor: 'rgba(125, 155, 135, 0.45)',
  },
  gameChoiceExcluded: {
    backgroundColor: 'rgba(255, 253, 249, 0.5)',
    borderColor: colors.line,
  },
  gameChoiceLocked: {
    opacity: 0.72,
  },
  gameChoicePressed: {
    opacity: 0.72,
  },
  gameChoiceTitle: {
    marginTop: 7,
    maxWidth: '82%',
    fontSize: 12.5,
    fontWeight: '600',
    color: colors.ink,
  },
  gameChoiceTitleExcluded: {
    color: colors.inkMuted,
  },
  check: {
    position: 'absolute',
    right: 10,
    top: 10,
    width: 19,
    height: 19,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: colors.lineStrong,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkOn: {
    backgroundColor: colors.sage,
    borderColor: colors.sage,
  },
  checkText: {
    fontSize: 11,
    lineHeight: 13,
    fontWeight: '700',
    color: colors.inkMuted,
  },
  checkTextOn: {
    color: colors.white,
  },
  setupAction: {
    marginTop: 26,
    alignItems: 'center',
  },
  centerBody: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 28,
    paddingBottom: 32,
  },
  kicker: {
    fontSize: 11,
    letterSpacing: 2,
    color: colors.inkMuted,
  },
  statsRow: {
    marginTop: 18,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 16,
  },
  stat: {
    minWidth: 58,
    alignItems: 'center',
  },
  statValue: {
    fontSize: 23,
    fontWeight: '600',
    color: colors.ink,
    fontVariant: ['tabular-nums'],
  },
  statLabel: {
    marginTop: 3,
    fontSize: 9.5,
    letterSpacing: 0.6,
    color: colors.inkMuted,
  },
  statDivider: {
    width: 1,
    height: 27,
    backgroundColor: colors.line,
  },
  gameCard: {
    width: '100%',
    maxWidth: 330,
    marginTop: 28,
    paddingVertical: 28,
    paddingHorizontal: 24,
    borderRadius: radii.lg + 2,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.55)',
    alignItems: 'center',
    shadowColor: '#8A7860',
    shadowOffset: { width: 0, height: 12 },
    shadowOpacity: 0.08,
    shadowRadius: 22,
    elevation: 3,
  },
  gameTitle: {
    marginTop: 16,
    fontSize: 25,
    fontWeight: '600',
    letterSpacing: 1,
    color: colors.ink,
  },
  gameTagline: {
    marginTop: 7,
    fontSize: 12,
    lineHeight: 19,
    letterSpacing: 0.3,
    color: colors.inkSoft,
    textAlign: 'center',
  },
  randomNote: {
    marginTop: 20,
    marginBottom: 6,
    fontSize: 10.5,
    letterSpacing: 0.8,
    color: colors.inkMuted,
  },
  ruleNote: {
    marginTop: 4,
    marginBottom: 18,
    fontSize: 11.5,
    letterSpacing: 0.4,
    color: colors.inkSoft,
    textAlign: 'center',
  },
  resultMark: {
    width: 64,
    height: 64,
    marginTop: 28,
    borderRadius: 32,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.sageTint,
  },
  resultMarkFailed: {
    backgroundColor: 'rgba(224, 138, 114, 0.2)',
  },
  resultMarkText: {
    fontSize: 30,
    lineHeight: 36,
    color: colors.sage,
  },
  resultMarkTextFailed: {
    color: colors.coral,
  },
  finalMark: {
    width: 64,
    height: 64,
    marginTop: 28,
    borderRadius: 32,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.sageTint,
  },
  finalMarkText: {
    fontSize: 27,
    lineHeight: 33,
    color: colors.sage,
  },
  resultTitle: {
    marginTop: 16,
    fontSize: 27,
    fontWeight: '600',
    letterSpacing: 1,
    color: colors.ink,
  },
  resultText: {
    marginTop: 10,
    maxWidth: 310,
    fontSize: 12,
    lineHeight: 19,
    letterSpacing: 0.2,
    color: colors.inkSoft,
    textAlign: 'center',
  },
  actions: {
    marginTop: 28,
    flexDirection: 'row',
    gap: 10,
  },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  endLink: {
    fontSize: 11,
    letterSpacing: 0.5,
    color: colors.inkMuted,
  },
  helpLink: {
    fontSize: 17,
    lineHeight: 20,
    fontWeight: '600',
    color: colors.inkSoft,
  },
  helpButton: {
    position: 'absolute',
    right: 18,
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.lineStrong,
    shadowColor: '#8A7860',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.12,
    shadowRadius: 10,
    elevation: 3,
    zIndex: 10,
  },
  helpButtonPressed: {
    opacity: 0.65,
  },
  helpButtonText: {
    fontSize: 17,
    lineHeight: 20,
    fontWeight: '600',
    color: colors.inkSoft,
  },
  abandonButton: {
    position: 'absolute',
    right: 18,
    height: 34,
    paddingHorizontal: 14,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.coral,
    shadowColor: '#8A7860',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.12,
    shadowRadius: 10,
    elevation: 3,
    zIndex: 10,
  },
  abandonButtonText: {
    fontSize: 13,
    fontWeight: '700',
    letterSpacing: 1,
    color: '#FFFFFF',
  },
  helpOverlay: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: 0,
    bottom: 0,
    backgroundColor: colors.bg,
    zIndex: 20,
  },
  resultBar: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
    paddingHorizontal: 18,
    paddingTop: 12,
    backgroundColor: colors.surface,
    borderTopWidth: 1,
    borderTopColor: colors.line,
    shadowColor: '#8A7860',
    shadowOffset: { width: 0, height: -6 },
    shadowOpacity: 0.08,
    shadowRadius: 16,
    elevation: 8,
    zIndex: 15,
  },
  resultBarInfo: {
    flex: 1,
  },
  resultBarTitle: {
    fontSize: 13,
    fontWeight: '600',
    letterSpacing: 0.4,
    color: colors.ink,
  },
  resultBarSub: {
    marginTop: 3,
    fontSize: 10,
    letterSpacing: 0.3,
    color: colors.inkMuted,
  },
  resultBarNext: {
    height: 36,
    paddingHorizontal: 15,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.ink,
  },
  resultBarNextText: {
    fontSize: 11.5,
    fontWeight: '500',
    letterSpacing: 0.4,
    color: colors.bg,
  },
  resultBarEnd: {
    height: 36,
    paddingHorizontal: 12,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: colors.lineStrong,
    alignItems: 'center',
    justifyContent: 'center',
  },
  resultBarEndText: {
    fontSize: 11,
    letterSpacing: 0.3,
    color: colors.inkSoft,
  },
});
