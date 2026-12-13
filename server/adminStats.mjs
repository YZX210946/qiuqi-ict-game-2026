/** 作者专用统计：从 players / rounds 的导出数据计算运营指标。纯函数，方便测试。 */

import {
  gameMetricKind,
  gameMetricLabel,
  gameSpecLabel,
  gameTitle,
} from '../src/games/catalog.ts';

const DAY_MS = 24 * 60 * 60 * 1000;
const TIME_ZONE = 'Asia/Shanghai';
const dayFormatter = new Intl.DateTimeFormat('en-CA', {
  timeZone: TIME_ZONE,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

function dayKey(at) {
  return dayFormatter.format(new Date(at));
}

function median(values) {
  if (values.length === 0) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 0
    ? Math.round((sorted[middle - 1] + sorted[middle]) / 2)
    : sorted[middle];
}

function percentile(values, ratio) {
  if (values.length === 0) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const index = Math.min(sorted.length - 1, Math.max(0, Math.ceil(sorted.length * ratio) - 1));
  return sorted[index];
}

function average(values) {
  if (values.length === 0) return null;
  return Math.round((values.reduce((sum, value) => sum + value, 0) / values.length) * 10) / 10;
}

function normalizeRound(value) {
  const playerId = String(value.playerId ?? value.player_id ?? '');
  const gameId = String(value.gameId ?? value.game_id ?? '');
  const at = Number(value.at);
  if (!playerId || !gameId || !Number.isFinite(at) || at <= 0) return null;
  const outcome = ['passed', 'failed', 'abandoned', 'ended'].includes(value.outcome)
    ? value.outcome
    : 'ended';
  const rawScore = value.score;
  const rawErrors = value.errors;
  const rawCombo = value.maxCombo ?? value.max_combo;
  const score = rawScore === null || rawScore === undefined ? null : Number(rawScore);
  const errors = rawErrors === null || rawErrors === undefined ? null : Number(rawErrors);
  const maxCombo = rawCombo === null || rawCombo === undefined ? null : Number(rawCombo);
  return {
    playerId,
    gameId,
    at,
    durationMs: Math.max(0, Number(value.durationMs ?? value.duration_ms) || 0),
    outcome,
    spec: String(value.spec ?? '').trim() || '默认规格',
    score: Number.isFinite(score) ? score : null,
    errors: Number.isFinite(errors) ? errors : null,
    maxCombo: Number.isFinite(maxCombo) ? maxCombo : null,
  };
}

function createBucket() {
  return {
    plays: 0,
    passed: 0,
    failed: 0,
    abandoned: 0,
    ended: 0,
    players: new Set(),
    durations: [],
    passedDurations: [],
    scores: [],
    errors: [],
    combos: [],
  };
}

function addToBucket(bucket, round) {
  bucket.plays += 1;
  bucket.players.add(round.playerId);
  // 放弃局只计入场次和通过率分母，不参与平均用时/得分/错误/连击。
  if (round.outcome !== 'abandoned') {
    bucket.durations.push(round.durationMs);
    if (round.score !== null) bucket.scores.push(round.score);
    if (round.errors !== null) bucket.errors.push(round.errors);
    if (round.maxCombo !== null) bucket.combos.push(round.maxCombo);
  }
  if (round.outcome === 'passed') {
    bucket.passed += 1;
    bucket.passedDurations.push(round.durationMs);
  } else if (round.outcome === 'failed') {
    bucket.failed += 1;
  } else if (round.outcome === 'abandoned') {
    bucket.abandoned += 1;
  } else {
    bucket.ended += 1;
  }
}

function finalizeBucket(bucket) {
  const decided = bucket.passed + bucket.failed + bucket.abandoned;
  const passRate =
    decided > 0 && !(bucket.ended > 0 && bucket.passed === 0)
      ? bucket.passed / decided
      : null;
  return {
    players: bucket.players.size,
    plays: bucket.plays,
    passed: bucket.passed,
    failed: bucket.failed,
    abandoned: bucket.abandoned,
    ended: bucket.ended,
    passRate,
    avgDurationMs:
      bucket.durations.length > 0
        ? Math.round(
            bucket.durations.reduce((sum, value) => sum + value, 0) / bucket.durations.length,
          )
        : null,
    medianDurationMs: median(bucket.durations),
    bestPassedMs:
      bucket.passedDurations.length > 0 ? Math.min(...bucket.passedDurations) : null,
    avgScore: average(bucket.scores),
    bestScore: bucket.scores.length > 0 ? Math.max(...bucket.scores) : null,
    avgErrors: average(bucket.errors),
    avgCombo: average(bucket.combos),
    bestCombo: bucket.combos.length > 0 ? Math.max(...bucket.combos) : null,
  };
}

export function computeAdminStats({
  players = [],
  rounds = [],
  days = 14,
  now = Date.now(),
} = {}) {
  const recentDays = Math.max(1, Math.min(90, Math.floor(days) || 14));
  const normalized = rounds.map(normalizeRound).filter(Boolean).sort((a, b) => a.at - b.at);
  const playerIds = new Set(
    players.map((player) => String(player.playerId ?? player.player_id ?? '')),
  );
  for (const round of normalized) playerIds.add(round.playerId);

  const roundsByPlayer = new Map();
  const daysByPlayer = new Map();
  const firstAtByPlayer = new Map();
  const allDays = new Set();
  const games = new Map();
  const dayStats = new Map();

  for (let index = 0; index < recentDays; index += 1) {
    const key = dayKey(now - index * DAY_MS);
    dayStats.set(key, { date: key, rounds: 0, players: new Set(), newPlayers: 0 });
  }

  for (const round of normalized) {
    const key = dayKey(round.at);
    allDays.add(key);
    if (dayStats.has(key)) {
      const day = dayStats.get(key);
      day.rounds += 1;
      day.players.add(round.playerId);
    }

    roundsByPlayer.set(round.playerId, (roundsByPlayer.get(round.playerId) ?? 0) + 1);
    if (!daysByPlayer.has(round.playerId)) daysByPlayer.set(round.playerId, new Set());
    daysByPlayer.get(round.playerId).add(key);
    if (!firstAtByPlayer.has(round.playerId) || round.at < firstAtByPlayer.get(round.playerId)) {
      firstAtByPlayer.set(round.playerId, round.at);
    }

    if (!games.has(round.gameId)) {
      games.set(round.gameId, {
        gameId: round.gameId,
        title: gameTitle(round.gameId),
        metricKind: gameMetricKind(round.gameId),
        metricLabel: gameMetricLabel(round.gameId),
        specLabel: gameSpecLabel(round.gameId),
        bucket: createBucket(),
        specs: new Map(),
      });
    }
    const game = games.get(round.gameId);
    addToBucket(game.bucket, round);

    if (!game.specs.has(round.spec)) game.specs.set(round.spec, createBucket());
    addToBucket(game.specs.get(round.spec), round);
  }

  for (const [playerId, at] of firstAtByPlayer) {
    const key = dayKey(at);
    if (dayStats.has(key)) dayStats.get(key).newPlayers += 1;
  }

  const playerRounds = [...playerIds].map((id) => roundsByPlayer.get(id) ?? 0);
  const activeDayCounts = [...daysByPlayer.values()].map((set) => set.size);
  const daily = [...dayStats.values()]
    .map((day) => ({
      date: day.date,
      rounds: day.rounds,
      players: day.players.size,
      newPlayers: day.newPlayers,
    }))
    .sort((a, b) => a.date.localeCompare(b.date));

  const gameStats = [...games.values()]
    .map((game) => {
      const summary = finalizeBucket(game.bucket);
      return {
        gameId: game.gameId,
        title: game.title,
        metricKind: game.metricKind,
        metricLabel: game.metricLabel,
        specLabel: game.specLabel,
        ...summary,
        specs: [...game.specs.entries()]
          .map(([spec, bucket]) => ({ spec, ...finalizeBucket(bucket) }))
          .sort((a, b) => b.plays - a.plays || a.spec.localeCompare(b.spec)),
      };
    })
    .sort((a, b) => b.plays - a.plays || b.players - a.players);

  const lastActivityAt = normalized.length > 0 ? normalized[normalized.length - 1].at : null;
  const sevenDaysAgo = now - 7 * DAY_MS;

  return {
    generatedAt: now,
    rangeDays: recentDays,
    timezone: TIME_ZONE,
    totals: {
      players: playerIds.size,
      rounds: normalized.length,
      totalMs: normalized.reduce((sum, round) => sum + round.durationMs, 0),
      activeDays: allDays.size,
      avgRoundsPerPlayer:
        playerIds.size > 0 ? Math.round((normalized.length / playerIds.size) * 10) / 10 : 0,
      medianRoundsPerPlayer: median(playerRounds),
      p90RoundsPerPlayer: percentile(playerRounds, 0.9),
      returningPlayers: activeDayCounts.filter((count) => count >= 2).length,
      newPlayers7d: [...firstAtByPlayer.values()].filter((at) => at >= sevenDaysAgo).length,
      lastActivityAt,
    },
    daily,
    games: gameStats,
    recent: normalized
      .slice(-10)
      .reverse()
      .map((round) => ({
        gameId: round.gameId,
        title: gameTitle(round.gameId),
        spec: round.spec,
        at: round.at,
        outcome: round.outcome,
        durationMs: round.durationMs,
        score: round.score,
      })),
  };
}
