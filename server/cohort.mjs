/**
 * 服务端群体聚合：直接复用客户端的纯函数，保证个人端和服务端算出的中位数/百分位一致。
 * 输入是数据库里的匿名快照，输出只包含汇总量和个人对比，不返回其他玩家明细。
 */
import { gameCatalogEntry } from '../src/games/catalog.ts';
import {
  aggregateCohort,
  buildComparisons,
} from '../src/lib/cohort/stats.ts';

function profileFromSnapshot(snapshot) {
  const games = (snapshot.games ?? []).map((game) => {
    const entry = gameCatalogEntry(game.gameId);
    const decided = game.passed + game.failed + game.abandoned;
    const specs =
      Array.isArray(game.specs) && game.specs.length > 0
        ? game.specs.map((spec) => {
            const specDecided = spec.passed + spec.failed + spec.abandoned;
            return {
              spec: spec.spec,
              plays: spec.plays,
              passed: spec.passed,
              failed: spec.failed,
              abandoned: spec.abandoned,
              ended: spec.ended,
              passRate: specDecided > 0 ? spec.passed / specDecided : null,
              avgMs: 0,
              avgPassedMs: spec.avgPassedMs,
              bestTimeMs: spec.bestTimeMs,
              avgScore: spec.bestScore,
              bestScore: spec.bestScore,
              avgErrors: null,
              avgCombo: null,
              bestCombo: null,
              lastPlayedAt: null,
              trend: 'unknown',
            };
          })
        : [
            {
              spec: null,
              plays: game.plays,
              passed: game.passed,
              failed: game.failed,
              abandoned: game.abandoned,
              ended: game.ended,
              passRate: decided > 0 ? game.passed / decided : null,
              avgMs: 0,
              avgPassedMs: game.avgPassedMs,
              bestTimeMs: game.bestTimeMs,
              avgScore: game.bestScore,
              bestScore: game.bestScore,
              avgErrors: game.avgErrors,
              avgCombo: null,
              bestCombo: null,
              lastPlayedAt: null,
              trend: 'unknown',
            },
          ];
    return {
      gameId: game.gameId,
      title: entry?.title ?? game.gameId,
      category: entry?.category ?? '其他',
      metricKind: entry?.metricKind ?? 'count',
      metricLabel: entry?.metricLabel ?? '成绩',
      specLabel: entry?.specLabel ?? '规格',
      plays: game.plays,
      passed: game.passed,
      failed: game.failed,
      abandoned: game.abandoned,
      ended: game.ended,
      passRate: decided > 0 ? game.passed / decided : null,
      totalMs: 0,
      avgMs: 0,
      avgPassedMs: game.avgPassedMs,
      bestTimeMs: game.bestTimeMs,
      avgScore: game.bestScore,
      bestScore: game.bestScore,
      avgErrors: game.avgErrors,
      avgCombo: null,
      bestCombo: null,
      lastPlayedAt: null,
      trend: 'unknown',
      specs,
    };
  });

  return {
    totalPlays: snapshot.totalPlays,
    totalMs: snapshot.totalMs,
    activeDays: snapshot.activeDays,
    firstPlayedAt: null,
    lastPlayedAt: null,
    overallPassRate: snapshot.overallPassRate,
    avgRoundMs: 0,
    avgRoundsPerDay: 0,
    games,
    categories: [],
    favorite: games[0] ?? null,
    strongest: null,
    weakest: null,
    currentStreak: 0,
    bestStreak: snapshot.bestStreak,
    peakHour: null,
  };
}

export function buildCohortOverview(snapshots, playerId) {
  const players = snapshots.map((entry) => ({
    id: entry.playerId,
    mine: entry.playerId === playerId,
    snapshot: entry.snapshot,
  }));
  const peers = players.filter((player) => !player.mine);
  const allStats = aggregateCohort(players);
  const peerStats = aggregateCohort(peers);
  const own = players.find((player) => player.mine);

  let comparisons = [];
  if (own && peers.length > 0) {
    const profile = profileFromSnapshot(own.snapshot);
    comparisons = buildComparisons(profile, peerStats);
  }

  return {
    players: allStats.players,
    rounds: allStats.rounds,
    updatedAt: allStats.updatedAt,
    games: allStats.games.map((game) => ({
      gameId: game.gameId,
      title: game.title,
      spec: game.spec,
      players: game.players,
      plays: game.plays,
      medianPassRate: game.medianPassRate,
      medianBestTimeMs: game.medianBestTimeMs,
      medianPlays: game.medianPlays,
    })),
    comparisons,
  };
}
