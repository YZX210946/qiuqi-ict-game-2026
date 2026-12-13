/** 匿名快照的生成与校验。纯函数，方便单测和防止服务端的脏数据。 */

import { gameCatalogEntry } from '../../games/catalog.ts';
import type { PlayerProfile } from '../analysis/metrics';
import type { RoundRecord, RoundOutcome } from '../rounds';
import type {
  CohortGameSnapshot,
  CohortRecentRound,
  CohortSnapshot,
  CohortSpecSnapshot,
} from './types';

export const MAX_RECENT_ROUNDS = 40;
const MAX_GAMES = 12;
const MAX_SPECS = 12;
const MAX_DURATION_MS = 6 * 60 * 60 * 1000;
const MAX_COUNT = 1_000_000;

const OUTCOMES: readonly RoundOutcome[] = ['passed', 'failed', 'abandoned', 'ended'];

function finite(value: unknown): number | undefined {
  const number = Number(value);
  return Number.isFinite(number) ? number : undefined;
}

function clampCount(value: unknown): number {
  const number = finite(value);
  if (number === undefined) return 0;
  return Math.min(MAX_COUNT, Math.max(0, Math.round(number)));
}

function clampRate(value: unknown): number | null {
  const number = finite(value);
  if (number === undefined) return null;
  return Math.min(1, Math.max(0, number));
}

function clampDuration(value: unknown): number {
  const number = finite(value);
  if (number === undefined) return 0;
  return Math.min(MAX_DURATION_MS, Math.max(0, number));
}

function optDuration(value: unknown): number | null {
  const number = finite(value);
  if (number === undefined || number < 0) return null;
  return Math.min(MAX_DURATION_MS, number);
}

export function emptyCohortSnapshot(now: number = Date.now()): CohortSnapshot {
  return {
    v: 1,
    updatedAt: now,
    totalPlays: 0,
    totalMs: 0,
    activeDays: 0,
    overallPassRate: null,
    bestStreak: 0,
    games: [],
    recent: [],
  };
}

export function buildCohortSnapshot(
  profile: PlayerProfile,
  rounds: readonly RoundRecord[],
  now: number = Date.now(),
): CohortSnapshot {
  const games: CohortGameSnapshot[] = profile.games.slice(0, MAX_GAMES).map((game) => ({
    gameId: game.gameId,
    plays: game.plays,
    passed: game.passed,
    failed: game.failed,
    abandoned: game.abandoned,
    ended: game.ended,
    bestTimeMs: game.bestTimeMs,
    avgPassedMs: game.avgPassedMs,
    avgErrors: game.avgErrors,
    bestScore: game.bestScore,
    specs: game.specs.slice(0, MAX_SPECS).map((spec) => ({
      spec: spec.spec,
      plays: spec.plays,
      passed: spec.passed,
      failed: spec.failed,
      abandoned: spec.abandoned,
      ended: spec.ended,
      bestTimeMs: spec.bestTimeMs,
      avgPassedMs: spec.avgPassedMs,
      bestScore: spec.bestScore,
    })),
  }));

  const recent: CohortRecentRound[] = rounds
    .slice()
    .sort((a, b) => a.at - b.at)
    .slice(-MAX_RECENT_ROUNDS)
    .map((round) => ({
      gameId: round.gameId,
      // 共享时把时间粗化到小时，避免暴露精确的游玩时刻。
      at: Math.floor(round.at / 3_600_000) * 3_600_000,
      durationMs: round.durationMs,
      outcome: round.outcome,
      ...(round.spec ? { spec: round.spec } : {}),
      ...(round.score !== undefined ? { score: round.score } : {}),
      ...(round.errors !== undefined ? { errors: round.errors } : {}),
    }));

  return {
    v: 1,
    updatedAt: now,
    totalPlays: profile.totalPlays,
    totalMs: profile.totalMs,
    activeDays: profile.activeDays,
    overallPassRate: profile.overallPassRate,
    bestStreak: profile.bestStreak,
    games,
    recent,
  };
}

/** 校验从服务端读出的快照；未知玩法、越界数字和超长数组都会被丢弃或收敛。 */
export function normalizeCohortSnapshot(value: unknown): CohortSnapshot | null {
  if (!value || typeof value !== 'object') return null;
  const raw = value as Partial<CohortSnapshot>;

  const games: CohortGameSnapshot[] = [];
  if (Array.isArray(raw.games)) {
    for (const item of raw.games) {
      if (!item || typeof item !== 'object') continue;
      const game = item as Partial<CohortGameSnapshot>;
      const gameId = typeof game.gameId === 'string' ? game.gameId.trim() : '';
      if (!gameId || !gameCatalogEntry(gameId)) continue;
      const passed = clampCount(game.passed);
      const failed = clampCount(game.failed);
      const abandoned = clampCount(game.abandoned);
      const ended = clampCount(game.ended);
      const plays = Math.max(clampCount(game.plays), passed + failed + abandoned + ended);
      const specs: CohortSpecSnapshot[] = [];
      if (Array.isArray(game.specs)) {
        for (const item of game.specs) {
          if (!item || typeof item !== 'object') continue;
          const spec = item as Partial<CohortSpecSnapshot>;
          const name = typeof spec.spec === 'string' ? spec.spec.trim().slice(0, 40) : '';
          if (!name) continue;
          const specPassed = clampCount(spec.passed);
          const specFailed = clampCount(spec.failed);
          const specAbandoned = clampCount(spec.abandoned);
          const specEnded = clampCount(spec.ended);
          specs.push({
            spec: name,
            plays: Math.max(
              clampCount(spec.plays),
              specPassed + specFailed + specAbandoned + specEnded,
            ),
            passed: specPassed,
            failed: specFailed,
            abandoned: specAbandoned,
            ended: specEnded,
            bestTimeMs: optDuration(spec.bestTimeMs),
            avgPassedMs: optDuration(spec.avgPassedMs),
            bestScore: finite(spec.bestScore) ?? null,
          });
          if (specs.length >= MAX_SPECS) break;
        }
      }
      games.push({
        gameId,
        plays,
        passed,
        failed,
        abandoned,
        ended,
        bestTimeMs: optDuration(game.bestTimeMs),
        avgPassedMs: optDuration(game.avgPassedMs),
        avgErrors: finite(game.avgErrors) ?? null,
        bestScore: finite(game.bestScore) ?? null,
        ...(specs.length > 0 ? { specs } : {}),
      });
      if (games.length >= MAX_GAMES) break;
    }
  }
  if (games.length === 0 && !Array.isArray(raw.recent)) return null;

  const recent: CohortRecentRound[] = [];
  if (Array.isArray(raw.recent)) {
    for (const item of raw.recent) {
      if (!item || typeof item !== 'object') continue;
      const round = item as Partial<CohortRecentRound>;
      const gameId = typeof round.gameId === 'string' ? round.gameId.trim() : '';
      if (!gameId || !gameCatalogEntry(gameId)) continue;
      const at = finite(round.at);
      if (at === undefined || at <= 0) continue;
      const outcome = OUTCOMES.includes(round.outcome as RoundOutcome)
        ? (round.outcome as RoundOutcome)
        : 'ended';
      const score = finite(round.score);
      const errors = finite(round.errors);
      const spec = typeof round.spec === 'string' ? round.spec.trim().slice(0, 40) : '';
      recent.push({
        gameId,
        at,
        durationMs: clampDuration(round.durationMs),
        outcome,
        ...(spec ? { spec } : {}),
        ...(score !== undefined ? { score } : {}),
        ...(errors !== undefined ? { errors: clampCount(errors) } : {}),
      });
      if (recent.length >= MAX_RECENT_ROUNDS) break;
    }
    recent.sort((a, b) => a.at - b.at);
  }

  const updatedAt = finite(raw.updatedAt);
  return {
    v: 1,
    updatedAt: updatedAt !== undefined && updatedAt > 0 ? updatedAt : Date.now(),
    totalPlays: clampCount(raw.totalPlays),
    totalMs: clampDuration(raw.totalMs),
    activeDays: Math.min(3650, clampCount(raw.activeDays)),
    overallPassRate: clampRate(raw.overallPassRate),
    bestStreak: Math.min(MAX_COUNT, clampCount(raw.bestStreak)),
    games,
    recent,
  };
}
