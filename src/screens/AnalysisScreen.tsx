import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Linking,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import { Header } from '../components/Header';
import { Screen } from '../components/Screen';
import {
  GAME_CATALOG,
  gameCategory,
  gameMetricKind,
  gameMetricLabel,
  gameSpecLabel,
  gameTitle,
} from '../games/catalog';
import { buildPlayerProfile, type PlayerProfile } from '../lib/analysis/metrics';
import {
  buildLocalReport,
  formatSeconds,
  formatTotalTime,
} from '../lib/analysis/report';
import { isAiConfigured, loadAiConfig } from '../lib/ai/config';
import { generateAiReport } from '../lib/ai/generate';
import { loadCachedReport, saveCachedReport } from '../lib/ai/reportCache';
import type { AiConfig, AnalysisReport } from '../lib/ai/types';
import {
  disableCohortSharing,
  enableCohortSharing,
  loadCohortSettings,
  type CohortSettings,
} from '../lib/cohort/config';
import { deleteMySharedData, fetchCohortOverview, syncCohortNow } from '../lib/cohort/sync';
import type { CohortOverview, CohortSummary, PlayerComparison } from '../lib/cohort/types';
import { tapFeedback } from '../lib/haptics';
import { fetchResearch } from '../lib/research/api';
import type { ResearchReference } from '../lib/research/types';
import { loadRounds } from '../lib/telemetry';
import type { RoundRecord } from '../lib/rounds';
import { useRouter } from '../navigation/Router';
import { colors, radii } from '../theme';

const NAMING = {
  titleOf: gameTitle,
  categoryOf: gameCategory,
  metricKindOf: gameMetricKind,
  metricLabelOf: gameMetricLabel,
  specLabelOf: gameSpecLabel,
};

function percent(rate: number | null): string {
  return rate === null ? '—' : `${Math.round(rate * 100)}%`;
}

/** 不依赖 Intl 的时间格式，避免部分原生环境没有完整 locale 支持。 */
function formatReportTime(at: number): string {
  const date = new Date(at);
  const pad = (value: number) => String(value).padStart(2, '0');
  return `${date.getMonth() + 1} 月 ${date.getDate()} 日 ${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

function StatCell({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.statCell}>
      <Text style={styles.statValue}>{value}</Text>
      <Text style={styles.statLabel}>{label}</Text>
    </View>
  );
}

function GameRow({
  game,
}: {
  game: PlayerProfile['games'][number];
}) {
  const rate = game.passRate;
  const value =
    rate !== null
      ? percent(rate)
      : game.avgScore !== null
        ? `均 ${Math.round(game.avgScore * 10) / 10}`
        : '—';
  return (
    <View style={styles.gameRow}>
      <View style={styles.gameText}>
        <View style={styles.gameTitleRow}>
          <Text style={styles.gameTitle}>{game.title}</Text>
          <Text style={styles.gamePlays}>{game.plays} 局</Text>
        </View>
        <Text style={styles.gameMeta}>
          {rate !== null
            ? `${game.category} · 通过率`
            : `${game.category} · 平均${game.metricLabel}`}
          {game.abandoned > 0 ? ` · 放弃 ${game.abandoned}` : ''}
          {game.bestTimeMs !== null && game.metricKind === 'time'
            ? ` · 最快 ${formatSeconds(game.bestTimeMs)}`
            : ''}
          {game.bestScore !== null && game.metricKind !== 'time'
            ? ` · 最好 ${Math.round(game.bestScore * 10) / 10} ${game.metricLabel}`
            : ''}
        </Text>
        {game.specs.length > 0 ? (
          <Text style={styles.gameSpecs}>
            {game.specLabel}：{game.specs.slice(0, 4).map((spec) => `${spec.spec} ${spec.plays} 局`).join(' · ')}
          </Text>
        ) : null}
        {rate !== null ? (
          <View style={styles.track}>
            <View style={[styles.trackFill, { width: `${Math.round(rate * 100)}%` }]} />
          </View>
        ) : null}
      </View>
      <Text style={styles.gameValue}>{value}</Text>
    </View>
  );
}

function ReportBody({ report }: { report: AnalysisReport }) {
  const sections = [
    { title: '值得一提', items: report.highlights },
    { title: '值得注意', items: report.cautions },
    { title: '下一步', items: report.suggestions },
  ].filter((section) => section.items.length > 0);

  return (
    <View>
      <Text style={styles.reportHeadline}>{report.headline}</Text>
      {sections.map((section) => (
        <View key={section.title} style={styles.reportSection}>
          <Text style={styles.reportSectionTitle}>{section.title}</Text>
          {section.items.map((item, index) => (
            <View key={`${section.title}-${index}`} style={styles.bulletRow}>
              <View style={styles.bullet} />
              <Text style={styles.bulletText}>{item}</Text>
            </View>
          ))}
        </View>
      ))}

      {report.references && report.references.length > 0 ? (
        <View style={styles.reportSection}>
          <Text style={styles.reportSectionTitle}>参考的权威资料</Text>
          {report.references.map((reference, index) => (
            <Pressable
              key={`${reference.url}-${index}`}
              onPress={() => {
                tapFeedback();
                void Linking.openURL(reference.url).catch(() => undefined);
              }}
              accessibilityRole="link"
              accessibilityLabel={`打开参考资料 ${index + 1}：${reference.title}`}
              style={({ pressed }) => [styles.referenceRow, pressed && styles.pressed]}
            >
              <Text style={styles.referenceTitle}>
                [{index + 1}] {reference.title}
              </Text>
              <Text style={styles.referenceMeta}>
                {reference.source}
                {reference.year ? ` · ${reference.year}` : ''}
              </Text>
            </Pressable>
          ))}
        </View>
      ) : null}
    </View>
  );
}

function CohortPanel({
  enabled,
  busy,
  error,
  stats,
  comparisons,
  confirmShare,
  confirmLeave,
  onRequestShare,
  onConfirmShare,
  onCancelShare,
  onRequestLeave,
  onConfirmLeave,
  onCancelLeave,
  onRefresh,
}: {
  enabled: boolean;
  busy: boolean;
  error: string | null;
  stats: CohortOverview | null;
  comparisons: PlayerComparison[];
  confirmShare: boolean;
  confirmLeave: boolean;
  onRequestShare: () => void;
  onConfirmShare: () => void;
  onCancelShare: () => void;
  onRequestLeave: () => void;
  onConfirmLeave: () => void;
  onCancelLeave: () => void;
  onRefresh: () => void;
}) {
  return (
    <View style={styles.cohortCard}>
      <View style={styles.cohortHead}>
        <Text style={styles.cohortTitle}>群体对比</Text>
        <View style={styles.badge}>
          <Text style={styles.badgeText}>
            {enabled ? `${stats?.players ?? 0} 位参与者` : '未参与'}
          </Text>
        </View>
      </View>

      {!enabled ? (
        <>
          <Text style={styles.aiPlaceholder}>
            让 AI 参考其他玩家的匿名汇总，看看自己在哪些玩法上更快、更稳。
          </Text>
          <Text style={styles.cohortNote}>
            参与后会把匿名汇总与逐局记录保存到服务端，其他玩家只会看到汇总对比，看不到你的明细；不含昵称、账号或设备标识。可随时退出并删除。
          </Text>
          {confirmShare ? (
            <View style={styles.cohortConfirm}>
              <Text style={styles.cohortConfirmText}>
                确认后，本机汇总与逐局记录会保存到服务端；其他玩家只会看到汇总对比，不会看到你的明细。
              </Text>
              <View style={styles.cohortActions}>
                <Pressable
                  onPress={onConfirmShare}
                  disabled={busy}
                  accessibilityRole="button"
                  accessibilityLabel="确认参与匿名共享"
                  style={({ pressed }) => [
                    styles.cohortPrimarySmall,
                    (pressed || busy) && styles.pressed,
                  ]}
                >
                  <Text style={styles.cohortPrimaryText}>
                    {busy ? '正在连接…' : '确认参与'}
                  </Text>
                </Pressable>
                <Pressable
                  onPress={onCancelShare}
                  accessibilityRole="button"
                  accessibilityLabel="取消参与"
                  style={({ pressed }) => [styles.cohortGhostSmall, pressed && styles.pressed]}
                >
                  <Text style={styles.cohortGhostText}>取消</Text>
                </Pressable>
              </View>
            </View>
          ) : (
            <Pressable
              onPress={onRequestShare}
              accessibilityRole="button"
              accessibilityLabel="参与匿名共享"
              style={({ pressed }) => [styles.primaryButton, pressed && styles.pressed]}
            >
              <Text style={styles.primaryButtonText}>参与匿名共享</Text>
            </Pressable>
          )}
          {error ? <Text style={styles.cohortError}>{error}</Text> : null}
        </>
      ) : (
        <>
          {busy && !stats ? (
            <ActivityIndicator color={colors.sage} style={styles.cohortSpinner} />
          ) : null}

          {error ? (
            <View style={styles.cohortErrorBox}>
              <Text style={styles.cohortError}>{error}</Text>
              <Pressable
                onPress={onRefresh}
                accessibilityRole="button"
                accessibilityLabel="重试读取群体数据"
                style={({ pressed }) => [styles.cohortLinkButton, pressed && styles.pressed]}
              >
                <Text style={styles.cohortLink}>重试</Text>
              </Pressable>
            </View>
          ) : null}

          {stats ? (
            stats.players === 0 ? (
              <Text style={styles.aiPlaceholder}>
                已参与，还没有同步数据；玩一局后会自动上传，等更多玩家加入后这里会出现对比。
              </Text>
            ) : stats.players === 1 ? (
              <Text style={styles.aiPlaceholder}>
                已参与，目前只有你的数据。等更多玩家加入后，这里会出现对比。
              </Text>
            ) : comparisons.length === 0 ? (
              <Text style={styles.aiPlaceholder}>
                已参与，但每个玩法/规格的样本还不够（至少 3 位其他玩家）。
              </Text>
            ) : (
              comparisons.slice(0, 4).map((item) => (
                <View key={`${item.gameId}-${item.spec ?? 'all'}`} style={styles.cohortRow}>
                  <View style={styles.cohortRowHead}>
                    <Text style={styles.cohortGame}>
                      {item.title}
                      {item.spec ? ` · ${item.spec}` : ''}
                    </Text>
                    <Text style={styles.cohortMetric}>{item.metricLabel}</Text>
                    <Text
                      style={[
                        styles.cohortPercent,
                        item.percentile < 50 && styles.cohortPercentLow,
                      ]}
                    >
                      {item.percentile}%
                    </Text>
                  </View>
                  <View style={styles.track}>
                    <View
                      style={[
                        styles.trackFill,
                        {
                          width: `${item.percentile}%` as `${number}%`,
                          backgroundColor:
                            item.percentile >= 50 ? colors.sage : colors.coral,
                        },
                      ]}
                    />
                  </View>
                  <Text style={styles.cohortFoot}>
                    超过 {item.percentile}% 的其他玩家 · 样本 {item.sample} 人
                  </Text>
                </View>
              ))
            )
          ) : null}

          <View style={styles.cohortFooter}>
            <Pressable
              onPress={onRefresh}
              accessibilityRole="button"
              accessibilityLabel="刷新群体数据"
              style={({ pressed }) => pressed && styles.pressed}
            >
              <Text style={styles.cohortLink}>刷新</Text>
            </Pressable>
            {confirmLeave ? (
              <View style={styles.cohortActions}>
                <Pressable
                  onPress={onConfirmLeave}
                  accessibilityRole="button"
                  accessibilityLabel="确认删除我的共享数据"
                  style={({ pressed }) => pressed && styles.pressed}
                >
                  <Text style={styles.cohortDanger}>确认删除</Text>
                </Pressable>
                <Pressable
                  onPress={onCancelLeave}
                  accessibilityRole="button"
                  accessibilityLabel="取消退出"
                  style={({ pressed }) => pressed && styles.pressed}
                >
                  <Text style={styles.cohortLink}>取消</Text>
                </Pressable>
              </View>
            ) : (
              <Pressable
                onPress={onRequestLeave}
                accessibilityRole="button"
                accessibilityLabel="退出并删除我的共享数据"
                style={({ pressed }) => pressed && styles.pressed}
              >
                <Text style={styles.cohortDanger}>退出并删除我的数据</Text>
              </Pressable>
            )}
          </View>
          <Text style={styles.cohortNote}>
            服务端最多读取最近 2000 位参与者；其他人只会看到汇总与自己的对比，看不到你的明细。
          </Text>
        </>
      )}
    </View>
  );
}

export function AnalysisScreen() {
  const router = useRouter();
  const [rounds, setRounds] = useState<RoundRecord[] | null>(null);
  const [config, setConfig] = useState<AiConfig | null>(null);
  const [report, setReport] = useState<AnalysisReport | null>(null);
  const [cachedRounds, setCachedRounds] = useState(0);
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sharing, setSharing] = useState<CohortSettings | null>(null);
  const [overview, setOverview] = useState<CohortOverview | null>(null);
  const [cohortBusy, setCohortBusy] = useState(false);
  const [cohortError, setCohortError] = useState<string | null>(null);
  const [confirmShare, setConfirmShare] = useState(false);
  const [confirmLeave, setConfirmLeave] = useState(false);
  const [researching, setResearching] = useState(false);
  const [researchError, setResearchError] = useState<string | null>(null);

  const refreshCohort = useCallback(async () => {
    setCohortBusy(true);
    setCohortError(null);
    try {
      const next = await fetchCohortOverview();
      setOverview(next);
    } catch (cause) {
      setOverview(null);
      setCohortError(
        cause instanceof Error ? cause.message : '读取群体数据失败，请稍后再试。',
      );
    } finally {
      setCohortBusy(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    Promise.all([
      loadRounds(),
      loadAiConfig(),
      loadCachedReport(),
      loadCohortSettings(),
    ]).then(([list, aiConfig, cached, cohortSettings]) => {
      if (!active) return;
      setRounds(list);
      setConfig(aiConfig);
      setSharing(cohortSettings);
      if (cached) {
        setReport(cached.report);
        setCachedRounds(cached.roundsTotal);
      }
      if (cohortSettings.enabled) {
        void refreshCohort();
      }
    });
    return () => {
      active = false;
    };
  }, [refreshCohort]);

  const profile = useMemo(
    () => (rounds ? buildPlayerProfile(rounds, NAMING) : null),
    [rounds],
  );
  const cohortComparisons = overview?.comparisons ?? [];
  const cohortSummary = useMemo<CohortSummary | null>(
    () =>
      overview
        ? {
            players: overview.players,
            totalRounds: overview.rounds,
            comparisons: overview.comparisons,
            games: overview.games.map((game) => ({
              title: game.title,
              spec: game.spec,
              players: game.players,
              medianPassRate: game.medianPassRate,
              medianBestTimeMs: game.medianBestTimeMs,
            })),
          }
        : null,
    [overview],
  );
  const configured = config ? isAiConfigured(config) : false;
  const dataChanged = report !== null && profile !== null && cachedRounds !== profile.totalPlays;

  const joinCohort = useCallback(async () => {
    setCohortBusy(true);
    setCohortError(null);
    const next = await enableCohortSharing();
    setSharing(next);
    const result = await syncCohortNow();
    if (result.status === 'unavailable') {
      setCohortError(result.message);
      const disabled = await disableCohortSharing();
      setSharing(disabled);
      setCohortBusy(false);
      return;
    }
    setConfirmShare(false);
    await refreshCohort();
    setCohortBusy(false);
  }, [refreshCohort]);

  const leaveCohort = useCallback(async () => {
    setCohortBusy(true);
    const deleted = await deleteMySharedData();
    const next = await disableCohortSharing();
    setSharing(next);
    setOverview(null);
    setConfirmLeave(false);
    if (!deleted) {
      setCohortError('已退出，但服务端删除失败，请联网后再试一次。');
    }
    setCohortBusy(false);
  }, []);

  const generate = useCallback(async () => {
    if (!profile || generating) return;
    setError(null);
    setResearchError(null);
    setGenerating(true);
    let references: ResearchReference[] = [];

    try {
      setResearching(true);
      const research = await fetchResearch(
        profile.games.slice(0, 4).map((game) => game.gameId),
      );
      references = research.references;
      if (research.error) setResearchError(research.error);
      setResearching(false);

      if (!configured || !config) {
        const local = {
          ...buildLocalReport(profile, Date.now(), GAME_CATALOG.length, cohortSummary),
          ...(references.length > 0 ? { references } : {}),
        };
        setReport(local);
        setCachedRounds(profile.totalPlays);
        await saveCachedReport(local, profile.totalPlays);
        return;
      }

      const aiReport = await generateAiReport(
        profile,
        config,
        cohortSummary,
        references,
      );
      setReport(aiReport);
      setCachedRounds(profile.totalPlays);
      await saveCachedReport(aiReport, profile.totalPlays);
    } catch (cause) {
      const message = cause instanceof Error ? cause.message : '生成失败，请稍后再试。';
      setError(message);
      // 失败时至少给一份本地报告，不让页面空着。
      const local = {
        ...buildLocalReport(profile, Date.now(), GAME_CATALOG.length, cohortSummary),
        ...(references.length > 0 ? { references } : {}),
      };
      setReport(local);
      setCachedRounds(profile.totalPlays);
      await saveCachedReport(local, profile.totalPlays);
    } finally {
      setResearching(false);
      setGenerating(false);
    }
  }, [cohortSummary, config, configured, generating, profile]);

  if (rounds === null || profile === null) {
    return (
      <Screen>
        <Header title="AI 分析" onBack={router.goHome} />
        <View style={styles.center}>
          <ActivityIndicator color={colors.coral} />
        </View>
      </Screen>
    );
  }

  if (profile.totalPlays === 0) {
    return (
      <Screen>
        <Header title="AI 分析" onBack={router.goHome} />
        <View style={styles.empty}>
          <Text style={styles.emptyTitle}>还没有游戏数据</Text>
          <Text style={styles.emptyText}>
            先随便玩几局，这里会自动收集每局的用时、通过情况和错误次数，再整理成一份简单的分析报告。
          </Text>
          <Pressable
            onPress={() => {
              tapFeedback();
              router.goHome();
            }}
            accessibilityRole="button"
            accessibilityLabel="去玩一局"
            style={({ pressed }) => [styles.primaryButton, pressed && styles.pressed]}
          >
            <Text style={styles.primaryButtonText}>去玩一局</Text>
          </Pressable>
        </View>
      </Screen>
    );
  }

  return (
    <Screen>
      <Header
        title="AI 分析"
        onBack={router.goHome}
        right={
          <Pressable
            onPress={() => {
              tapFeedback();
              router.openSettings();
            }}
            accessibilityRole="button"
            accessibilityLabel="AI 设置"
            hitSlop={10}
          >
            <Text style={styles.headerLink}>设置</Text>
          </Pressable>
        }
      />
      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
        bounces={false}
      >
        <Text style={styles.kicker}>你的游戏画像</Text>
        <Text style={styles.title}>
          {profile.favorite ? `最常玩${profile.favorite.title}` : '慢慢玩，也能看出变化'}
        </Text>
        <Text style={styles.subtitle}>
          {profile.activeDays} 天里玩过 {profile.totalPlays} 局，数据只保存在本机。
        </Text>

        <View style={styles.statsGrid}>
          <StatCell label="总场次" value={`${profile.totalPlays}`} />
          <StatCell label="累计时长" value={formatTotalTime(profile.totalMs)} />
          <StatCell label="活跃天数" value={`${profile.activeDays}`} />
          <StatCell label="总通过率" value={percent(profile.overallPassRate)} />
        </View>

        <View style={styles.aiCard}>
          <View style={styles.aiHead}>
            <Text style={styles.aiTitle}>AI 分析报告</Text>
            <View style={styles.badge}>
              <Text style={styles.badgeText}>
                {report ? (report.source === 'ai' ? 'AI 生成' : '本地规则') : '待生成'}
              </Text>
            </View>
          </View>

          {report ? (
            <ReportBody report={report} />
          ) : (
            <Text style={styles.aiPlaceholder}>
              把上面的数据交给 AI，整理出一份简单、具体、不说教的分析。
            </Text>
          )}

          {dataChanged ? (
            <Text style={styles.aiHint}>这份报告生成后，你又玩了新的局，可以重新生成。</Text>
          ) : null}

          {!configured ? (
            <View style={styles.setupBox}>
              <Text style={styles.setupText}>
                还没有配置 AI 服务。可以在设置里填入 OpenAI 兼容的地址与 Key（默认 DeepSeek），也可以先看本地规则报告。
              </Text>
              <Pressable
                onPress={() => {
                  tapFeedback();
                  router.openSettings();
                }}
                accessibilityRole="button"
                accessibilityLabel="去设置 AI"
                style={({ pressed }) => [styles.linkButton, pressed && styles.pressed]}
              >
                <Text style={styles.linkButtonText}>去设置 →</Text>
              </Pressable>
            </View>
          ) : null}

          {error ? (
            <View style={styles.errorBox}>
              <Text style={styles.errorText}>{error}</Text>
            </View>
          ) : null}

          {researching ? (
            <Text style={styles.researchStatus}>
              正在联网检索 Europe PMC / Crossref 的权威资料…
            </Text>
          ) : researchError ? (
            <Text style={styles.researchWarning}>{researchError}</Text>
          ) : null}

          <Pressable
            onPress={() => {
              tapFeedback();
              void generate();
            }}
            disabled={generating}
            accessibilityRole="button"
            accessibilityLabel={report ? '重新生成报告' : '生成报告'}
            accessibilityState={{ disabled: generating }}
            style={({ pressed }) => [
              styles.primaryButton,
              styles.generateButton,
              (pressed || generating) && styles.pressed,
            ]}
          >
            {generating ? (
              <ActivityIndicator color={colors.bg} />
            ) : (
              <Text style={styles.primaryButtonText}>
                {report ? '重新生成' : configured ? '生成 AI 报告' : '生成离线报告'}
              </Text>
            )}
          </Pressable>

          <Text style={styles.aiFoot}>
            {report
              ? `基于 ${profile.totalPlays} 局记录${
                  report.references && report.references.length > 0
                    ? ` · 引用 ${report.references.length} 篇联网资料`
                    : ''
                } · ${formatReportTime(report.generatedAt)}`
              : '报告只根据本机记录生成；生成时会联网检索权威资料。'}
          </Text>
        </View>

        <CohortPanel
          enabled={sharing?.enabled === true}
          busy={cohortBusy}
          error={cohortError}
          stats={overview}
          comparisons={cohortComparisons}
          confirmShare={confirmShare}
          confirmLeave={confirmLeave}
          onRequestShare={() => {
            tapFeedback();
            setConfirmShare(true);
          }}
          onConfirmShare={() => {
            tapFeedback();
            void joinCohort();
          }}
          onCancelShare={() => setConfirmShare(false)}
          onRequestLeave={() => {
            tapFeedback();
            setConfirmLeave(true);
          }}
          onConfirmLeave={() => {
            tapFeedback();
            void leaveCohort();
          }}
          onCancelLeave={() => setConfirmLeave(false)}
          onRefresh={() => {
            tapFeedback();
            void refreshCohort();
          }}
        />

        <View style={styles.card}>
          <Text style={styles.cardTitle}>各游戏表现</Text>
          {profile.games.map((game) => (
            <GameRow key={game.gameId} game={game} />
          ))}
          {profile.bestStreak >= 2 ? (
            <Text style={styles.streakNote}>
              最长连续通过 {profile.bestStreak} 局
              {profile.currentStreak >= 2 ? `，现在连续 ${profile.currentStreak} 局` : ''}。
            </Text>
          ) : null}
        </View>

        <View style={styles.footer}>
          <Text style={styles.footerText}>慢一点，也没关系。</Text>
        </View>
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  content: {
    paddingHorizontal: 24,
    paddingTop: 8,
    paddingBottom: 40,
  },
  headerLink: {
    fontSize: 12,
    letterSpacing: 1,
    color: colors.inkMuted,
  },
  kicker: {
    fontSize: 10.5,
    letterSpacing: 2,
    color: colors.inkMuted,
  },
  title: {
    marginTop: 10,
    fontSize: 25,
    lineHeight: 34,
    fontWeight: '500',
    letterSpacing: 0.4,
    color: colors.ink,
  },
  subtitle: {
    marginTop: 8,
    fontSize: 12.5,
    lineHeight: 19,
    color: colors.inkSoft,
  },
  statsGrid: {
    marginTop: 20,
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  statCell: {
    flexGrow: 1,
    flexBasis: '45%',
    paddingVertical: 16,
    paddingHorizontal: 16,
    borderRadius: radii.md,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.line,
  },
  statValue: {
    fontSize: 20,
    fontWeight: '600',
    letterSpacing: 0.3,
    color: colors.ink,
    fontVariant: ['tabular-nums'],
  },
  statLabel: {
    marginTop: 5,
    fontSize: 10.5,
    letterSpacing: 1,
    color: colors.inkMuted,
  },
  card: {
    marginTop: 14,
    padding: 18,
    borderRadius: radii.lg,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.line,
  },
  cardTitle: {
    fontSize: 10.5,
    fontWeight: '600',
    letterSpacing: 2,
    color: colors.inkMuted,
    marginBottom: 6,
  },
  gameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 11,
    borderBottomWidth: 1,
    borderBottomColor: colors.line,
  },
  gameText: {
    flex: 1,
    paddingRight: 12,
  },
  gameTitleRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 8,
  },
  gameTitle: {
    fontSize: 14.5,
    fontWeight: '600',
    color: colors.ink,
  },
  gamePlays: {
    fontSize: 10.5,
    color: colors.inkMuted,
  },
  gameMeta: {
    marginTop: 4,
    fontSize: 10.5,
    letterSpacing: 0.2,
    color: colors.inkSoft,
  },
  gameSpecs: {
    marginTop: 4,
    fontSize: 9.5,
    lineHeight: 14,
    color: colors.inkMuted,
  },
  track: {
    marginTop: 7,
    height: 4,
    borderRadius: 2,
    backgroundColor: colors.bgSoft,
    overflow: 'hidden',
  },
  trackFill: {
    height: 4,
    borderRadius: 2,
    backgroundColor: colors.sage,
  },
  gameValue: {
    fontSize: 16,
    fontWeight: '600',
    color: colors.ink,
    fontVariant: ['tabular-nums'],
  },
  streakNote: {
    marginTop: 12,
    fontSize: 11.5,
    lineHeight: 18,
    color: colors.inkSoft,
  },
  cohortCard: {
    marginTop: 14,
    padding: 20,
    borderRadius: radii.lg,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: 'rgba(125, 155, 135, 0.28)',
  },
  cohortHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  cohortTitle: {
    fontSize: 15.5,
    fontWeight: '600',
    letterSpacing: 0.4,
    color: colors.ink,
  },
  cohortNote: {
    marginTop: 10,
    fontSize: 10.5,
    lineHeight: 16,
    color: colors.inkMuted,
  },
  cohortConfirm: {
    marginTop: 14,
    padding: 14,
    borderRadius: radii.md,
    backgroundColor: colors.coralTint,
  },
  cohortConfirmText: {
    fontSize: 11.5,
    lineHeight: 18,
    color: '#8F5344',
  },
  cohortActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
  },
  cohortPrimarySmall: {
    marginTop: 12,
    height: 38,
    paddingHorizontal: 18,
    borderRadius: radii.pill,
    backgroundColor: colors.ink,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cohortPrimaryText: {
    fontSize: 12,
    fontWeight: '500',
    color: colors.bg,
  },
  cohortGhostSmall: {
    marginTop: 12,
    height: 38,
    paddingHorizontal: 18,
    borderRadius: radii.pill,
    borderWidth: 1,
    borderColor: colors.lineStrong,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cohortGhostText: {
    fontSize: 12,
    color: colors.ink,
  },
  cohortError: {
    marginTop: 10,
    fontSize: 11.5,
    lineHeight: 18,
    color: '#A25B48',
  },
  cohortErrorBox: {
    marginTop: 10,
    padding: 12,
    borderRadius: radii.sm,
    backgroundColor: colors.coralTint,
  },
  cohortSpinner: {
    marginTop: 16,
  },
  cohortRow: {
    marginTop: 16,
  },
  cohortRowHead: {
    flexDirection: 'row',
    alignItems: 'baseline',
  },
  cohortGame: {
    fontSize: 13.5,
    fontWeight: '600',
    color: colors.ink,
  },
  cohortMetric: {
    marginLeft: 8,
    flex: 1,
    fontSize: 10.5,
    color: colors.inkMuted,
  },
  cohortPercent: {
    fontSize: 16,
    fontWeight: '600',
    color: colors.ink,
    fontVariant: ['tabular-nums'],
  },
  cohortPercentLow: {
    color: colors.coral,
  },
  cohortFoot: {
    marginTop: 5,
    fontSize: 10.5,
    color: colors.inkMuted,
  },
  cohortFooter: {
    marginTop: 16,
    paddingTop: 14,
    borderTopWidth: 1,
    borderTopColor: colors.line,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  cohortLink: {
    fontSize: 11.5,
    color: colors.inkSoft,
  },
  cohortLinkButton: {
    marginTop: 8,
    alignSelf: 'flex-start',
  },
  cohortDanger: {
    fontSize: 11.5,
    fontWeight: '500',
    color: '#A25B48',
  },
  aiCard: {
    marginTop: 14,
    padding: 20,
    borderRadius: radii.lg,
    backgroundColor: colors.skyTint,
    borderWidth: 1,
    borderColor: 'rgba(143, 174, 198, 0.28)',
  },
  aiHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  aiTitle: {
    fontSize: 15.5,
    fontWeight: '600',
    letterSpacing: 0.4,
    color: colors.ink,
  },
  badge: {
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: radii.pill,
    backgroundColor: 'rgba(255, 255, 255, 0.7)',
  },
  badgeText: {
    fontSize: 9.5,
    letterSpacing: 0.8,
    color: colors.inkSoft,
  },
  aiPlaceholder: {
    marginTop: 12,
    fontSize: 12.5,
    lineHeight: 20,
    color: colors.inkSoft,
  },
  reportHeadline: {
    marginTop: 14,
    fontSize: 18,
    lineHeight: 27,
    fontWeight: '500',
    letterSpacing: 0.3,
    color: colors.ink,
  },
  reportSection: {
    marginTop: 16,
  },
  reportSectionTitle: {
    fontSize: 10.5,
    fontWeight: '600',
    letterSpacing: 2,
    color: colors.inkMuted,
    marginBottom: 7,
  },
  bulletRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    marginTop: 5,
  },
  bullet: {
    width: 4,
    height: 4,
    borderRadius: 2,
    marginTop: 7,
    marginRight: 9,
    backgroundColor: colors.sky,
  },
  bulletText: {
    flex: 1,
    fontSize: 12.5,
    lineHeight: 19,
    color: colors.ink,
  },
  referenceRow: {
    marginTop: 8,
    paddingHorizontal: 10,
    paddingVertical: 9,
    borderRadius: radii.sm,
    backgroundColor: 'rgba(255, 255, 255, 0.68)',
  },
  referenceTitle: {
    fontSize: 11.5,
    lineHeight: 17,
    color: colors.ink,
    textDecorationLine: 'underline',
  },
  referenceMeta: {
    marginTop: 3,
    fontSize: 9.5,
    lineHeight: 14,
    color: colors.inkMuted,
  },
  aiHint: {
    marginTop: 14,
    fontSize: 11,
    lineHeight: 17,
    color: colors.inkMuted,
  },
  researchStatus: {
    marginTop: 12,
    fontSize: 11,
    lineHeight: 17,
    color: colors.sky,
  },
  researchWarning: {
    marginTop: 12,
    fontSize: 11,
    lineHeight: 17,
    color: '#A25B48',
  },
  setupBox: {
    marginTop: 16,
    padding: 14,
    borderRadius: radii.md,
    backgroundColor: 'rgba(255, 255, 255, 0.65)',
  },
  setupText: {
    fontSize: 11.5,
    lineHeight: 18,
    color: colors.inkSoft,
  },
  linkButton: {
    marginTop: 8,
    alignSelf: 'flex-start',
  },
  linkButtonText: {
    fontSize: 11.5,
    fontWeight: '600',
    color: colors.ink,
  },
  errorBox: {
    marginTop: 14,
    padding: 12,
    borderRadius: radii.sm,
    backgroundColor: colors.coralTint,
  },
  errorText: {
    fontSize: 11.5,
    lineHeight: 18,
    color: '#A25B48',
  },
  primaryButton: {
    marginTop: 18,
    height: 46,
    borderRadius: radii.pill,
    backgroundColor: colors.ink,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 24,
  },
  generateButton: {
    marginTop: 18,
  },
  primaryButtonText: {
    fontSize: 14,
    fontWeight: '500',
    letterSpacing: 0.6,
    color: colors.bg,
  },
  pressed: {
    opacity: 0.7,
  },
  aiFoot: {
    marginTop: 12,
    fontSize: 10,
    lineHeight: 16,
    color: colors.inkMuted,
  },
  empty: {
    flex: 1,
    paddingHorizontal: 32,
    justifyContent: 'center',
    alignItems: 'center',
  },
  emptyTitle: {
    fontSize: 21,
    fontWeight: '500',
    color: colors.ink,
  },
  emptyText: {
    marginTop: 12,
    fontSize: 12.5,
    lineHeight: 21,
    textAlign: 'center',
    color: colors.inkSoft,
  },
  footer: {
    marginTop: 36,
    alignItems: 'center',
  },
  footerText: {
    fontSize: 11,
    letterSpacing: 2,
    color: colors.inkMuted,
  },
});
