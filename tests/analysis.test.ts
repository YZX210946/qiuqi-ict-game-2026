import assert from 'node:assert/strict';
import test from 'node:test';

import { buildPlayerProfile } from '../src/lib/analysis/metrics.ts';
import type { RoundRecord } from '../src/lib/rounds.ts';

const naming = {
  titleOf: (id: string) =>
    ({ schulte: '舒尔特', 'color-match': '颜色反应', sudoku: '数独' })[id] ?? id,
  categoryOf: (id: string) =>
    ({ schulte: '专注', 'color-match': '反应', sudoku: '逻辑' })[id] ?? '其他',
  metricKindOf: (id: string) => (id === 'color-match' ? 'count' : ('time' as const)),
  metricLabelOf: (id: string) => (id === 'color-match' ? '连对' : '用时'),
};

const at = (day: number, hour: number, minute = 0) =>
  new Date(2026, 11, day, hour, minute, 0, 0).getTime();

function round(overrides: Partial<RoundRecord>): RoundRecord {
  return {
    gameId: 'schulte',
    at: at(1, 10),
    durationMs: 30_000,
    outcome: 'passed',
    ...overrides,
  };
}

const sample: RoundRecord[] = [
  round({ at: at(1, 10), durationMs: 30_000, outcome: 'passed' }),
  round({ at: at(1, 10, 5), durationMs: 40_000, outcome: 'passed' }),
  round({
    gameId: 'color-match',
    at: at(1, 10, 10),
    durationMs: 15_000,
    outcome: 'ended',
    score: 5,
    maxCombo: 5,
  }),
  round({ at: at(2, 10), durationMs: 50_000, outcome: 'failed', errors: 3 }),
  round({
    gameId: 'sudoku',
    at: at(2, 10, 5),
    durationMs: 90_000,
    outcome: 'passed',
    spec: '4×4',
  }),
  round({
    gameId: 'sudoku',
    at: at(2, 10, 10),
    durationMs: 20_000,
    outcome: 'abandoned',
    spec: '4×4',
  }),
  round({
    gameId: 'sudoku',
    at: at(2, 10, 15),
    durationMs: 80_000,
    outcome: 'passed',
    spec: '4×4',
  }),
  round({ at: at(2, 10, 20), durationMs: 35_000, outcome: 'passed' }),
];

test('汇总总场次、活跃天数与总时长', () => {
  const profile = buildPlayerProfile(sample, naming);
  assert.equal(profile.totalPlays, 8);
  assert.equal(profile.activeDays, 2);
  assert.equal(profile.totalMs, 360_000);
  assert.equal(profile.avgRoundsPerDay, 4);
  assert.equal(profile.peakHour, 10);
  assert.equal(profile.categories[0].category, '专注');
  assert.equal(profile.categories[0].plays, 4);
});

test('同一玩法的不同规格分开统计', () => {
  const specRounds = [
    round({ spec: '3×3', durationMs: 20_000, outcome: 'passed' }),
    round({ spec: '3×3', durationMs: 25_000, outcome: 'passed' }),
    round({ spec: '5×5', durationMs: 60_000, outcome: 'passed' }),
    round({ spec: '5×5', durationMs: 70_000, outcome: 'failed' }),
  ];
  const profile = buildPlayerProfile(specRounds, naming);
  const game = profile.games[0];
  assert.equal(game.specs.length, 2);
  const small = game.specs.find((spec) => spec.spec === '3×3');
  const large = game.specs.find((spec) => spec.spec === '5×5');
  assert.ok(small);
  assert.ok(large);
  assert.equal(small.plays, 2);
  assert.equal(small.bestTimeMs, 20_000);
  assert.equal(large.plays, 2);
  assert.equal(large.passRate, 0.5);
  assert.equal(game.bestTimeMs, 20_000);
});

test('每个游戏的通过率、用时与最佳成绩', () => {  const profile = buildPlayerProfile(sample, naming);
  const schulte = profile.games.find((game) => game.gameId === 'schulte');
  assert.ok(schulte);
  assert.equal(schulte.plays, 4);
  assert.equal(schulte.passed, 3);
  assert.equal(schulte.failed, 1);
  assert.equal(schulte.passRate, 3 / 4);
  assert.equal(schulte.bestTimeMs, 30_000);
  assert.equal(schulte.avgPassedMs, 35_000);

  const color = profile.games.find((game) => game.gameId === 'color-match');
  assert.ok(color);
  assert.equal(color.passRate, null);
  assert.equal(color.avgScore, 5);

  const sudoku = profile.games.find((game) => game.gameId === 'sudoku');
  assert.ok(sudoku);
  assert.equal(sudoku.passRate, 2 / 3);
  assert.equal(sudoku.abandoned, 1);
});

test('放弃局不计入平均用时、得分、错误和连击', () => {
  const abandonedSample = [
    round({ durationMs: 10_000, outcome: 'passed', score: 100, errors: 1, maxCombo: 5 }),
    round({ durationMs: 30_000, outcome: 'failed', score: 80, errors: 2, maxCombo: 3 }),
    round({ durationMs: 100_000, outcome: 'abandoned', score: 200, errors: 99, maxCombo: 99 }),
  ];
  const profile = buildPlayerProfile(abandonedSample, naming);
  const game = profile.games[0];
  assert.equal(game.avgMs, 20_000);
  assert.equal(game.avgScore, 90);
  assert.equal(game.bestScore, 100);
  assert.equal(game.avgErrors, 1.5);
  assert.equal(game.avgCombo, 4);
  assert.equal(game.bestCombo, 5);
  assert.equal(game.passRate, 1 / 3);
});

test('最常玩、强项、弱项与连续通过', () => {
  const profile = buildPlayerProfile(sample, naming);
  assert.equal(profile.favorite?.gameId, 'schulte');
  assert.equal(profile.strongest?.gameId, 'schulte');
  assert.equal(profile.weakest?.gameId, 'sudoku');
  // 通过 / 通过 / 结束 / 失败 / 通过 / 放弃 / 通过 / 通过
  assert.equal(profile.currentStreak, 3);
  assert.equal(profile.bestStreak, 3);
  assert.equal(profile.overallPassRate, 5 / 7);
});

test('最近 5 局变好或变差会体现为趋势', () => {
  const base = at(1, 9);
  const make = (outcomes: RoundRecord['outcome'][]): RoundRecord[] =>
    outcomes.map((outcome, index) =>
      round({ at: base + index * 60_000, outcome, durationMs: 30_000 }),
    );

  const improving = buildPlayerProfile(
    make(['failed', 'failed', 'failed', 'failed', 'failed', 'passed', 'passed', 'passed', 'passed', 'passed']),
    naming,
  );
  assert.equal(improving.games[0].trend, 'up');

  const declining = buildPlayerProfile(
    make(['passed', 'passed', 'passed', 'passed', 'passed', 'failed', 'failed', 'failed', 'failed', 'failed']),
    naming,
  );
  assert.equal(declining.games[0].trend, 'down');

  const steady = buildPlayerProfile(
    make(['passed', 'passed', 'failed', 'passed', 'failed', 'passed', 'passed', 'failed', 'passed', 'failed']),
    naming,
  );
  assert.equal(steady.games[0].trend, 'steady');
});

test('空记录也能生成安全的画像', () => {
  const profile = buildPlayerProfile([], naming);
  assert.equal(profile.totalPlays, 0);
  assert.equal(profile.activeDays, 0);
  assert.equal(profile.favorite, null);
  assert.equal(profile.overallPassRate, null);
  assert.equal(profile.bestStreak, 0);
  assert.deepEqual(profile.games, []);
});
