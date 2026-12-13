/** 群体聚合与百分位计算。纯函数，不依赖存储和网络。 */

import { gameCatalogEntry, gameTitle } from '../../games/catalog.ts';
import type { PlayerProfile } from '../analysis/metrics';
import type {
  CohortGameStats,
  CohortPlayer,
  CohortStats,
  CohortSummary,
  ComparisonMetric,
  PlayerComparison,
} from './types';

function median(values: readonly number[]): number | null {
  if (values.length === 0) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 0
    ? (sorted[middle - 1] + sorted[middle]) / 2
    : sorted[middle];
}

interface GameBucket {
  passRates: number[];
  bestTimes: number[];
  scores: number[];
  playsList: number[];
  players: number;
  plays: number;
}

export function aggregateCohort(players: readonly CohortPlayer[]): CohortStats {
  const buckets = new Map<string, GameBucket>();
  let rounds = 0;
  let updatedAt: number | null = null;
  let activePlayers = 0;

  for (const player of players) {
    const snapshot = player.snapshot;
    if (snapshot.totalPlays > 0) activePlayers += 1;
    rounds += snapshot.totalPlays;
    if (updatedAt === null || snapshot.updatedAt > updatedAt) {
      updatedAt = snapshot.updatedAt;
    }

    for (const game of snapshot.games) {
      if (!gameCatalogExists(game.gameId)) continue;
      let bucket = buckets.get(game.gameId);
      if (!bucket) {
        bucket = {
          passRates: [],
          bestTimes: [],
          scores: [],
          playsList: [],
          players: 0,
          plays: 0,
        };
        buckets.set(game.gameId, bucket);
      }
      bucket.plays += game.plays;
      bucket.playsList.push(game.plays);
      if (game.plays > 0) bucket.players += 1;
      const decided = game.passed + game.failed + game.abandoned;
      if (decided > 0) bucket.passRates.push(game.passed / decided);
      if (game.bestTimeMs !== null && game.bestTimeMs > 0) {
        bucket.bestTimes.push(game.bestTimeMs);
      }
      if (game.bestScore !== null) bucket.scores.push(game.bestScore);
    }
  }

  const games: CohortGameStats[] = [...buckets.entries()]
    .map(([gameId, bucket]) => ({
      gameId,
      title: gameTitle(gameId),
      players: bucket.players,
      plays: bucket.plays,
      passRates: bucket.passRates,
      bestTimes: bucket.bestTimes,
      scores: bucket.scores,
      medianPassRate: median(bucket.passRates),
      medianBestTimeMs: median(bucket.bestTimes),
      medianPlays: median(bucket.playsList),
    }))
    .sort((a, b) => b.players - a.players || b.plays - a.plays);

  return {
    players: activePlayers,
    rounds,
    updatedAt,
    games,
  };
}

function gameCatalogExists(gameId: string): boolean {
  // 只有已知玩法会进入汇总，避免服务端数据里的任意文本影响报告。
  return Boolean(gameCatalogEntry(gameId));
}

/** 返回「超过多少比例的其他玩家」，0–100。 */
export function percentileOf(
  value: number,
  values: readonly number[],
  better: 'higher' | 'lower',
): number {
  const samples = values.filter((item) => Number.isFinite(item));
  if (samples.length === 0) return 0;
  let beaten = 0;
  for (const sample of samples) {
    if (better === 'higher' ? sample < value : sample > value) {
      beaten += 1;
    } else if (sample === value) {
      beaten += 0.5;
    }
  }
  return Math.round((beaten / samples.length) * 100);
}

export function buildComparisons(
  profile: PlayerProfile,
  cohort: CohortStats,
  minSample = 3,
): PlayerComparison[] {
  const comparisons: PlayerComparison[] = [];

  for (const game of profile.games) {
    const stats = cohort.games.find((item) => item.gameId === game.gameId);
    if (!stats) continue;

    let metric: ComparisonMetric;
    let value: number | null = null;
    let better: 'higher' | 'lower' = 'higher';
    let metricLabel = game.metricLabel;

    if (game.metricKind === 'time') {
      metric = 'time';
      value = game.bestTimeMs;
      better = 'lower';
      metricLabel = '用时';
    } else if (game.passRate !== null) {
      metric = 'passRate';
      value = game.passRate;
      metricLabel = '通过率';
    } else {
      metric = 'score';
      value = game.bestScore ?? game.avgScore;
      better = 'higher';
    }

    if (value === null || !Number.isFinite(value)) continue;

    const samples =
      metric === 'time'
        ? stats.bestTimes
        : metric === 'passRate'
          ? stats.passRates
          : stats.scores;
    if (samples.length < minSample) continue;

    comparisons.push({
      gameId: game.gameId,
      title: game.title,
      metric,
      metricLabel,
      value,
      percentile: percentileOf(value, samples, better),
      sample: samples.length,
      better,
    });
  }

  return comparisons.sort(
    (a, b) => b.sample - a.sample || Math.abs(b.percentile - 50) - Math.abs(a.percentile - 50),
  );
}

export function summarizeCohort(
  stats: CohortStats,
  comparisons: readonly PlayerComparison[],
): CohortSummary {
  return {
    players: stats.players,
    totalRounds: stats.rounds,
    comparisons: comparisons.slice(0, 4),
    games: stats.games.slice(0, 5).map((game) => ({
      title: game.title,
      players: game.players,
      medianPassRate: game.medianPassRate,
      medianBestTimeMs: game.medianBestTimeMs,
    })),
  };
}
