/** 把逐局记录聚合成玩家画像的纯函数。不依赖 React 与存储，可直接跑单测。 */

import type { RoundRecord } from '../rounds';

export type Trend = 'up' | 'down' | 'steady' | 'unknown';

export type MetricKind = 'time' | 'count' | 'score';

export interface GameStats {
  gameId: string;
  title: string;
  category: string;
  /** 主要成绩的理解方式：用时越短越好，或数值越大越好。 */
  metricKind: MetricKind;
  /** 主要成绩的称呼，例如「连对」「用时」。 */
  metricLabel: string;
  /** 规格维度的称呼，例如「盘面」「棋盘 · 模式」。 */
  specLabel: string;
  plays: number;
  passed: number;
  failed: number;
  abandoned: number;
  ended: number;
  /** 通过率 = passed / (passed + failed + abandoned)；没有可判定局时为 null。 */
  passRate: number | null;
  totalMs: number;
  /** 所有有时长记录的平均用时。 */
  avgMs: number;
  /** 只统计通过局的平均用时，用于「平均通关用时」。 */
  avgPassedMs: number | null;
  /** 通过局里最快的用时。 */
  bestTimeMs: number | null;
  /** 主要成绩的平均值（连对 / 抓到数 / 收益等）。 */
  avgScore: number | null;
  /** 主要成绩的最好值。 */
  bestScore: number | null;
  avgErrors: number | null;
  avgCombo: number | null;
  bestCombo: number | null;
  lastPlayedAt: number | null;
  /** 最近 5 局与之前 5 局的对比。 */
  trend: Trend;
  /** 同一玩法下按规格拆分；3×3 与 5×5、4×4 与 8×8 不混算。 */
  specs: SpecStats[];
}

export interface SpecStats {
  spec: string;
  plays: number;
  passed: number;
  failed: number;
  abandoned: number;
  ended: number;
  passRate: number | null;
  avgMs: number;
  avgPassedMs: number | null;
  bestTimeMs: number | null;
  avgScore: number | null;
  bestScore: number | null;
  avgErrors: number | null;
  avgCombo: number | null;
  bestCombo: number | null;
  lastPlayedAt: number | null;
  trend: Trend;
}

export interface CategoryStat {
  category: string;
  plays: number;
}

export interface PlayerProfile {
  totalPlays: number;
  totalMs: number;
  activeDays: number;
  firstPlayedAt: number | null;
  lastPlayedAt: number | null;
  /** 总体通过率 = 所有 passed / (passed + failed + abandoned)。 */
  overallPassRate: number | null;
  avgRoundMs: number;
  avgRoundsPerDay: number;
  /** 按游玩次数从多到少排序。 */
  games: GameStats[];
  categories: CategoryStat[];
  favorite: GameStats | null;
  strongest: GameStats | null;
  weakest: GameStats | null;
  /** 当前连续通过局数（失败清零，放弃/无胜负不计入也不打断）。 */
  currentStreak: number;
  bestStreak: number;
  /** 最常在哪个小时玩（0–23，本地时间）。 */
  peakHour: number | null;
}

export interface ProfileNaming {
  titleOf: (gameId: string) => string;
  categoryOf: (gameId: string) => string;
  metricKindOf: (gameId: string) => MetricKind;
  metricLabelOf: (gameId: string) => string;
  specLabelOf?: (gameId: string) => string;
}

function average(values: readonly number[]): number | null {
  if (values.length === 0) return null;
  return values.reduce((sum, value) => sum + value, 0) / values.length;
}

function localDayKey(at: number): string {
  const date = new Date(at);
  return `${date.getFullYear()}-${date.getMonth() + 1}-${date.getDate()}`;
}

function passRateOf(rounds: readonly RoundRecord[]): number | null {
  const passed = rounds.filter((round) => round.outcome === 'passed').length;
  const failed = rounds.filter((round) => round.outcome === 'failed').length;
  const abandoned = rounds.filter((round) => round.outcome === 'abandoned').length;
  // 放弃按「没有通过」计入分母，避免「一半放弃也显示 100%」。
  const total = passed + failed + abandoned;
  return total === 0 ? null : passed / total;
}

function trendOf(rounds: readonly RoundRecord[]): Trend {
  if (rounds.length < 6) return 'unknown';
  const ordered = [...rounds].sort((a, b) => a.at - b.at);
  const recent = ordered.slice(-5);
  const prior = ordered.slice(-10, -5);

  const recentRate = passRateOf(recent);
  const priorRate = passRateOf(prior);
  if (recentRate !== null && priorRate !== null) {
    const delta = recentRate - priorRate;
    if (delta >= 0.15) return 'up';
    if (delta <= -0.15) return 'down';
    return 'steady';
  }

  const recentScore = average(
    recent.map((round) => round.score).filter((score): score is number => score !== undefined),
  );
  const priorScore = average(
    prior.map((round) => round.score).filter((score): score is number => score !== undefined),
  );
  if (recentScore === null || priorScore === null) return 'unknown';
  if (priorScore === 0) return recentScore > 0 ? 'up' : 'steady';
  const ratio = (recentScore - priorScore) / Math.abs(priorScore);
  if (ratio >= 0.08) return 'up';
  if (ratio <= -0.08) return 'down';
  return 'steady';
}

function buildSpecStats(spec: string, rounds: readonly RoundRecord[]): SpecStats {
  const passed = rounds.filter((round) => round.outcome === 'passed');
  const failed = rounds.filter((round) => round.outcome === 'failed');
  const abandoned = rounds.filter((round) => round.outcome === 'abandoned');
  const ended = rounds.filter((round) => round.outcome === 'ended');
  // 放弃局保留在通过率和场次里，但不参与平均用时/得分/错误/连击，避免长时间挂机拉偏均值。
  const valid = rounds.filter((round) => round.outcome !== 'abandoned');
  const durations = valid.map((round) => round.durationMs).filter((duration) => duration > 0);
  const passedDurations = passed
    .map((round) => round.durationMs)
    .filter((duration) => duration > 0);
  const scores = valid
    .map((round) => round.score)
    .filter((score): score is number => score !== undefined);
  const errors = valid
    .map((round) => round.errors)
    .filter((error): error is number => error !== undefined);
  const combos = valid
    .map((round) => round.maxCombo)
    .filter((combo): combo is number => combo !== undefined);
  const lastPlayedAt = rounds.reduce<number | null>(
    (latest, round) => (latest === null || round.at > latest ? round.at : latest),
    null,
  );

  return {
    spec,
    plays: rounds.length,
    passed: passed.length,
    failed: failed.length,
    abandoned: abandoned.length,
    ended: ended.length,
    passRate: passRateOf(rounds),
    avgMs: average(durations) ?? 0,
    avgPassedMs: average(passedDurations),
    bestTimeMs: passedDurations.length > 0 ? Math.min(...passedDurations) : null,
    avgScore: average(scores),
    bestScore: scores.length > 0 ? Math.max(...scores) : null,
    avgErrors: average(errors),
    avgCombo: average(combos),
    bestCombo: combos.length > 0 ? Math.max(...combos) : null,
    lastPlayedAt,
    trend: trendOf(rounds),
  };
}

function buildGameStats(
  gameId: string,
  rounds: readonly RoundRecord[],
  naming: ProfileNaming,
): GameStats {
  const passed = rounds.filter((round) => round.outcome === 'passed');
  const failed = rounds.filter((round) => round.outcome === 'failed');
  const abandoned = rounds.filter((round) => round.outcome === 'abandoned');
  const ended = rounds.filter((round) => round.outcome === 'ended');
  const bySpec = new Map<string, RoundRecord[]>();
  for (const round of rounds) {
    const spec = round.spec?.trim() || '默认规格';
    const list = bySpec.get(spec);
    if (list) list.push(round);
    else bySpec.set(spec, [round]);
  }

  const durations = rounds
    .map((round) => round.durationMs)
    .filter((duration) => duration > 0);
  const validDurations = rounds
    .filter((round) => round.outcome !== 'abandoned')
    .map((round) => round.durationMs)
    .filter((duration) => duration > 0);
  const passedDurations = passed
    .map((round) => round.durationMs)
    .filter((duration) => duration > 0);
  const scores = rounds
    .filter((round) => round.outcome !== 'abandoned')
    .map((round) => round.score)
    .filter((score): score is number => score !== undefined);
  const errors = rounds
    .filter((round) => round.outcome !== 'abandoned')
    .map((round) => round.errors)
    .filter((error): error is number => error !== undefined);
  const combos = rounds
    .filter((round) => round.outcome !== 'abandoned')
    .map((round) => round.maxCombo)
    .filter((combo): combo is number => combo !== undefined);

  const lastPlayedAt = rounds.reduce<number | null>(
    (latest, round) => (latest === null || round.at > latest ? round.at : latest),
    null,
  );

  return {
    gameId,
    title: naming.titleOf(gameId),
    category: naming.categoryOf(gameId),
    metricKind: naming.metricKindOf(gameId),
    metricLabel: naming.metricLabelOf(gameId),
    specLabel: naming.specLabelOf?.(gameId) ?? '规格',
    plays: rounds.length,
    passed: passed.length,
    failed: failed.length,
    abandoned: abandoned.length,
    ended: ended.length,
    passRate: passRateOf(rounds),
    totalMs: durations.reduce((sum, duration) => sum + duration, 0),
    avgMs: average(validDurations) ?? 0,
    avgPassedMs: average(passedDurations),
    bestTimeMs: passedDurations.length > 0 ? Math.min(...passedDurations) : null,
    avgScore: average(scores),
    bestScore: scores.length > 0 ? Math.max(...scores) : null,
    avgErrors: average(errors),
    avgCombo: average(combos),
    bestCombo: combos.length > 0 ? Math.max(...combos) : null,
    lastPlayedAt,
    trend: trendOf(rounds),
    specs: [...bySpec.entries()]
      .map(([spec, list]) => buildSpecStats(spec, list))
      .sort((a, b) => b.plays - a.plays || a.spec.localeCompare(b.spec)),
  };
}

export function buildPlayerProfile(
  rounds: readonly RoundRecord[],
  naming: ProfileNaming,
): PlayerProfile {
  const ordered = [...rounds].sort((a, b) => a.at - b.at);
  const byGame = new Map<string, RoundRecord[]>();
  const days = new Set<string>();
  const hours = new Map<number, number>();

  for (const round of ordered) {
    const list = byGame.get(round.gameId);
    if (list) list.push(round);
    else byGame.set(round.gameId, [round]);
    days.add(localDayKey(round.at));
    const hour = new Date(round.at).getHours();
    hours.set(hour, (hours.get(hour) ?? 0) + 1);
  }

  const games = [...byGame.entries()]
    .map(([gameId, list]) => buildGameStats(gameId, list, naming))
    .sort((a, b) => b.plays - a.plays || (b.lastPlayedAt ?? 0) - (a.lastPlayedAt ?? 0));

  const categories = new Map<string, number>();
  for (const game of games) {
    categories.set(game.category, (categories.get(game.category) ?? 0) + game.plays);
  }

  const totalMs = games.reduce((sum, game) => sum + game.totalMs, 0);
  const passRate = passRateOf(ordered);

  let currentStreak = 0;
  let bestStreak = 0;
  for (const round of ordered) {
    if (round.outcome === 'passed') {
      currentStreak += 1;
      bestStreak = Math.max(bestStreak, currentStreak);
    } else if (round.outcome === 'failed') {
      currentStreak = 0;
    }
  }

  const rated = games.filter(
    (game) =>
      game.passRate !== null && game.passed + game.failed + game.abandoned >= 2,
  );
  const strongest = rated.length
    ? [...rated].sort(
        (a, b) => (b.passRate ?? 0) - (a.passRate ?? 0) || b.plays - a.plays,
      )[0]
    : null;
  const weakest = rated.length
    ? [...rated].sort(
        (a, b) => (a.passRate ?? 0) - (b.passRate ?? 0) || b.plays - a.plays,
      )[0]
    : null;

  let peakHour: number | null = null;
  let peakCount = 0;
  for (const [hour, count] of hours) {
    if (count > peakCount) {
      peakHour = hour;
      peakCount = count;
    }
  }

  const activeDays = days.size;
  const avgRoundMs =
    ordered.filter((round) => round.durationMs > 0).length === 0
      ? 0
      : totalMs / ordered.filter((round) => round.durationMs > 0).length;

  return {
    totalPlays: ordered.length,
    totalMs,
    activeDays,
    firstPlayedAt: ordered.length > 0 ? ordered[0].at : null,
    lastPlayedAt: ordered.length > 0 ? ordered[ordered.length - 1].at : null,
    overallPassRate: passRate,
    avgRoundMs,
    avgRoundsPerDay: activeDays === 0 ? 0 : ordered.length / activeDays,
    games,
    categories: [...categories.entries()]
      .map(([category, plays]) => ({ category, plays }))
      .sort((a, b) => b.plays - a.plays),
    favorite: games.length > 0 ? games[0] : null,
    strongest,
    weakest,
    currentStreak,
    bestStreak,
    peakHour,
  };
}
