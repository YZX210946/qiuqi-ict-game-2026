import assert from 'node:assert/strict';
import test from 'node:test';

import { buildPlayerProfile } from '../src/lib/analysis/metrics.ts';
import type { RoundRecord } from '../src/lib/rounds.ts';
import {
  MAX_RECENT_ROUNDS,
  buildCohortSnapshot,
  normalizeCohortSnapshot,
} from '../src/lib/cohort/snapshot.ts';
import {
  aggregateCohort,
  buildComparisons,
  percentileOf,
  summarizeCohort,
} from '../src/lib/cohort/stats.ts';
import type {
  CohortPlayer,
  CohortSnapshot,
} from '../src/lib/cohort/types.ts';

const naming = {
  titleOf: (id: string) =>
    ({ schulte: '舒尔特', sudoku: '数独', 'color-match': '颜色反应' })[id] ?? id,
  categoryOf: (id: string) => (id === 'color-match' ? '反应' : '专注'),
  metricKindOf: (id: string) =>
    id === 'color-match' ? ('count' as const) : ('time' as const),
  metricLabelOf: (id: string) => (id === 'color-match' ? '连对' : '用时'),
};

const at = (minutes: number) => new Date(2026, 11, 1, 10, 0).getTime() + minutes * 60_000;

function round(overrides: Partial<RoundRecord>): RoundRecord {
  return {
    gameId: 'schulte',
    at: at(0),
    durationMs: 30_000,
    outcome: 'passed',
    ...overrides,
  };
}

function emptySnapshot(overrides: Partial<CohortSnapshot> = {}): CohortSnapshot {
  return {
    v: 1,
    updatedAt: at(0),
    totalPlays: 0,
    totalMs: 0,
    activeDays: 0,
    overallPassRate: null,
    bestStreak: 0,
    games: [],
    recent: [],
    ...overrides,
  };
}

function player(
  id: string,
  overrides: Partial<CohortSnapshot>,
  mine = false,
): CohortPlayer {
  return { id, mine, snapshot: emptySnapshot(overrides) };
}

test('快照只包含汇总与最近 40 局，不包含身份信息', () => {
  const rounds = Array.from({ length: 45 }, (_, index) =>
    round({ at: at(index), durationMs: 20_000 + index }),
  );
  const profile = buildPlayerProfile(rounds, naming);
  const snapshot = buildCohortSnapshot(profile, rounds, 123_456);

  assert.equal(snapshot.v, 1);
  assert.equal(snapshot.updatedAt, 123_456);
  assert.equal(snapshot.totalPlays, 45);
  assert.equal(snapshot.recent.length, MAX_RECENT_ROUNDS);
  assert.equal(snapshot.recent[0].at, Math.floor(at(5) / 3_600_000) * 3_600_000);
  assert.equal(snapshot.games.length, 1);
  assert.equal(JSON.stringify(snapshot).includes('device'), false);
});

test('损坏或恶意的共享数据会被过滤和收敛', () => {
  assert.equal(normalizeCohortSnapshot(null), null);
  assert.equal(normalizeCohortSnapshot({ games: [], recent: [] }) !== null, true);

  const normalized = normalizeCohortSnapshot({
    v: 99,
    updatedAt: 123,
    totalPlays: 10 ** 9,
    totalMs: 10 ** 12,
    activeDays: 99999,
    overallPassRate: 8,
    bestStreak: -3,
    games: [
      {
        gameId: 'unknown-game',
        plays: 10,
        passed: 2,
        failed: 1,
        abandoned: 0,
        ended: 0,
        bestTimeMs: -5,
      },
      {
        gameId: 'schulte',
        plays: 1,
        passed: 3,
        failed: 1,
        abandoned: 0,
        ended: 0,
        bestTimeMs: 50_000,
        avgErrors: 'oops',
        bestScore: '3',
      },
    ],
    recent: [
      { gameId: 'unknown-game', at: 1000, durationMs: 1000, outcome: 'passed' },
      { gameId: 'schulte', at: 2000, durationMs: -1, outcome: 'weird', score: '9' },
      { gameId: 'schulte', at: 0, durationMs: 1, outcome: 'passed' },
    ],
  });
  assert.ok(normalized);
  assert.equal(normalized.totalPlays, 1_000_000);
  assert.equal(normalized.totalMs, 6 * 60 * 60 * 1000);
  assert.equal(normalized.activeDays, 3650);
  assert.equal(normalized.overallPassRate, 1);
  assert.equal(normalized.games.length, 1);
  assert.equal(normalized.games[0].gameId, 'schulte');
  assert.equal(normalized.games[0].plays, 4);
  assert.equal(normalized.games[0].bestTimeMs, 50_000);
  assert.equal(normalized.games[0].avgErrors, null);
  assert.equal(normalized.games[0].bestScore, 3);
  assert.equal(normalized.recent.length, 1);
  assert.equal(normalized.recent[0].outcome, 'ended');
  assert.equal(normalized.recent[0].durationMs, 0);
});

test('群体中位数只使用已知玩法并忽略空快照', () => {
  const players = [
    player('a', {
      totalPlays: 4,
      games: [
        {
          gameId: 'schulte',
          plays: 4,
          passed: 4,
          failed: 0,
          abandoned: 0,
          ended: 0,
          bestTimeMs: 30_000,
          avgPassedMs: 30_000,
          avgErrors: 0,
          bestScore: null,
        },
      ],
    }),
    player('b', {
      totalPlays: 2,
      games: [
        {
          gameId: 'schulte',
          plays: 2,
          passed: 1,
          failed: 1,
          abandoned: 0,
          ended: 0,
          bestTimeMs: 40_000,
          avgPassedMs: 40_000,
          avgErrors: 1,
          bestScore: null,
        },
      ],
    }),
    player('c', {
      totalPlays: 1,
      games: [
        {
          gameId: 'schulte',
          plays: 1,
          passed: 0,
          failed: 1,
          abandoned: 0,
          ended: 0,
          bestTimeMs: 50_000,
          avgPassedMs: null,
          avgErrors: 2,
          bestScore: null,
        },
      ],
    }),
    player('empty', {}),
  ];

  const stats = aggregateCohort(players);
  assert.equal(stats.players, 3);
  assert.equal(stats.rounds, 7);
  assert.equal(stats.games.length, 1);
  assert.equal(stats.games[0].players, 3);
  assert.equal(stats.games[0].plays, 7);
  assert.equal(stats.games[0].medianPassRate, 0.5);
  assert.equal(stats.games[0].medianBestTimeMs, 40_000);
  assert.equal(stats.games[0].medianPlays, 2);
});

test('百分位按指标方向计算，平局按半个人头', () => {
  assert.equal(percentileOf(30_000, [40_000, 50_000], 'lower'), 100);
  assert.equal(percentileOf(45_000, [40_000, 50_000], 'lower'), 50);
  assert.equal(percentileOf(60_000, [40_000, 50_000], 'lower'), 0);
  assert.equal(percentileOf(0.5, [0.5], 'higher'), 50);
  assert.equal(percentileOf(0.5, [0, 1], 'higher'), 50);
  assert.equal(percentileOf(1, [0, 0.5], 'higher'), 100);
  assert.equal(percentileOf(1, [], 'higher'), 0);
});

test('个人对比只使用样本足够的玩法', () => {
  const rounds = [
    round({ durationMs: 30_000 }),
    round({ at: at(1), durationMs: 32_000 }),
    round({ at: at(2), durationMs: 34_000 }),
    round({ at: at(3), durationMs: 36_000, outcome: 'failed', errors: 2 }),
  ];
  const profile = buildPlayerProfile(rounds, naming);
  const stats = aggregateCohort([
    player('a', {
      totalPlays: 2,
      games: [
        {
          gameId: 'schulte',
          plays: 2,
          passed: 2,
          failed: 0,
          abandoned: 0,
          ended: 0,
          bestTimeMs: 40_000,
          avgPassedMs: 40_000,
          avgErrors: 0,
          bestScore: null,
        },
      ],
    }),
    player('b', {
      totalPlays: 2,
      games: [
        {
          gameId: 'schulte',
          plays: 2,
          passed: 1,
          failed: 1,
          abandoned: 0,
          ended: 0,
          bestTimeMs: 50_000,
          avgPassedMs: 50_000,
          avgErrors: 1,
          bestScore: null,
        },
      ],
    }),
    player('c', {
      totalPlays: 2,
      games: [
        {
          gameId: 'schulte',
          plays: 2,
          passed: 0,
          failed: 2,
          abandoned: 0,
          ended: 0,
          bestTimeMs: 60_000,
          avgPassedMs: null,
          avgErrors: 3,
          bestScore: null,
        },
      ],
    }),
  ]);

  const comparisons = buildComparisons(profile, stats);
  assert.equal(comparisons.length, 1);
  const time = comparisons.find((item) => item.metric === 'time');
  assert.ok(time);
  assert.equal(time.percentile, 100);
  assert.equal(time.sample, 3);

  const sparse = aggregateCohort([
    player('a', {
      totalPlays: 1,
      games: [
        {
          gameId: 'schulte',
          plays: 1,
          passed: 1,
          failed: 0,
          abandoned: 0,
          ended: 0,
          bestTimeMs: 30_000,
          avgPassedMs: 30_000,
          avgErrors: 0,
          bestScore: null,
        },
      ],
    }),
  ]);
  assert.deepEqual(buildComparisons(profile, sparse), []);
});

test('群体摘要只保留少量可展示信息', () => {
  const stats = aggregateCohort([
    player('a', {
      totalPlays: 2,
      games: [
        {
          gameId: 'schulte',
          plays: 2,
          passed: 2,
          failed: 0,
          abandoned: 0,
          ended: 0,
          bestTimeMs: 30_000,
          avgPassedMs: 30_000,
          avgErrors: 0,
          bestScore: null,
        },
      ],
    }),
  ]);
  const comparisons = [
    {
      gameId: 'schulte',
      title: '舒尔特',
      metric: 'time' as const,
      metricLabel: '用时',
      value: 30_000,
      percentile: 100,
      sample: 3,
      better: 'lower' as const,
    },
  ];
  const summary = summarizeCohort(stats, comparisons);
  assert.equal(summary.players, 1);
  assert.equal(summary.totalRounds, 2);
  assert.equal(summary.games[0].title, '舒尔特');
  assert.equal(summary.comparisons.length, 1);
});
