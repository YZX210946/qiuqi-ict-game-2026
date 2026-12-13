import assert from 'node:assert/strict';
import test from 'node:test';

import { computeAdminStats } from '../server/adminStats.mjs';

const now = Date.parse('2026-12-13T12:00:00+08:00');
const day1 = Date.parse('2026-12-12T10:00:00+08:00');
const day2 = Date.parse('2026-12-13T09:00:00+08:00');

const players = [
  { playerId: 'p1', snapshot: {} },
  { playerId: 'p2', snapshot: {} },
  { playerId: 'p3', snapshot: {} },
];

const rounds = [
  { playerId: 'p1', gameId: 'schulte', at: day1, durationMs: 30_000, outcome: 'passed' },
  { playerId: 'p1', gameId: 'sudoku', at: day1 + 60_000, durationMs: 60_000, outcome: 'passed' },
  { playerId: 'p1', gameId: 'color-match', at: day1 + 120_000, durationMs: 15_000, outcome: 'ended' },
  { playerId: 'p2', gameId: 'schulte', at: day2, durationMs: 40_000, outcome: 'failed' },
  { playerId: 'p2', gameId: 'whack-a-mole', at: day2 + 60_000, durationMs: 30_000, outcome: 'passed' },
  { playerId: 'p3', gameId: 'sudoku', at: day2 + 120_000, durationMs: 50_000, outcome: 'passed' },
  { playerId: 'p1', gameId: 'schulte', at: day2 + 180_000, durationMs: 35_000, outcome: 'passed' },
];

test('作者统计汇总总人数、局数、回访和新玩家', () => {
  const stats = computeAdminStats({ players, rounds, days: 7, now });
  assert.equal(stats.totals.players, 3);
  assert.equal(stats.totals.rounds, 7);
  assert.equal(stats.totals.totalMs, 260_000);
  assert.equal(stats.totals.activeDays, 2);
  assert.equal(stats.totals.returningPlayers, 1);
  assert.equal(stats.totals.newPlayers7d, 3);
  assert.equal(stats.totals.medianRoundsPerPlayer, 2);
  assert.equal(stats.totals.p90RoundsPerPlayer, 4);
  assert.equal(stats.totals.avgRoundsPerPlayer, 2.3);
});

test('作者统计给出每日趋势与各玩法通过率', () => {
  const stats = computeAdminStats({ players, rounds, days: 7, now });
  assert.equal(stats.daily.length, 7);
  const first = stats.daily.find((day) => day.date === '2026-12-12');
  const second = stats.daily.find((day) => day.date === '2026-12-13');
  assert.deepEqual(first, { date: '2026-12-12', rounds: 3, players: 1, newPlayers: 1 });
  assert.deepEqual(second, { date: '2026-12-13', rounds: 4, players: 3, newPlayers: 2 });

  const schulte = stats.games.find((game) => game.gameId === 'schulte');
  assert.ok(schulte);
  assert.equal(schulte.players, 2);
  assert.equal(schulte.plays, 3);
  assert.equal(schulte.passed, 2);
  assert.equal(schulte.failed, 1);
  assert.equal(schulte.passRate, 2 / 3);
  assert.equal(schulte.bestPassedMs, 30_000);

  const color = stats.games.find((game) => game.gameId === 'color-match');
  assert.ok(color);
  assert.equal(color.passRate, null);
});

test('作者统计按规格拆分，3×3 与 5×5 不混算', () => {
  const stats = computeAdminStats({
    players: [{ playerId: 'p1' }],
    rounds: [
      { playerId: 'p1', gameId: 'sliding-puzzle', spec: '3×3', at: day2, durationMs: 20_000, outcome: 'passed' },
      { playerId: 'p1', gameId: 'sliding-puzzle', spec: '5×5', at: day2 + 10_000, durationMs: 60_000, outcome: 'passed' },
      { playerId: 'p1', gameId: 'sliding-puzzle', spec: '5×5', at: day2 + 20_000, durationMs: 70_000, outcome: 'failed' },
    ],
    days: 7,
    now,
  });
  const game = stats.games.find((item) => item.gameId === 'sliding-puzzle');
  assert.ok(game);
  assert.equal(game.specs.length, 2);
  const small = game.specs.find((spec) => spec.spec === '3×3');
  const large = game.specs.find((spec) => spec.spec === '5×5');
  assert.ok(small);
  assert.ok(large);
  assert.equal(small.bestPassedMs, 20_000);
  assert.equal(small.passRate, 1);
  assert.equal(large.bestPassedMs, 60_000);
  assert.equal(large.passRate, 0.5);
});

test('放弃局不参与作者统计的平均指标', () => {
  const stats = computeAdminStats({
    players: [{ playerId: 'p1' }],
    rounds: [
      { playerId: 'p1', gameId: 'schulte', spec: '25 数字 · 方格', at: day2, durationMs: 10_000, outcome: 'passed', score: 100, errors: 1 },
      { playerId: 'p1', gameId: 'schulte', spec: '25 数字 · 方格', at: day2 + 10_000, durationMs: 30_000, outcome: 'failed', score: 80, errors: 2 },
      { playerId: 'p1', gameId: 'schulte', spec: '25 数字 · 方格', at: day2 + 20_000, durationMs: 100_000, outcome: 'abandoned', score: 200, errors: 99 },
    ],
    days: 7,
    now,
  });
  const game = stats.games[0];
  assert.equal(game.avgDurationMs, 20_000);
  assert.equal(game.medianDurationMs, 20_000);
  assert.equal(game.avgScore, 90);
  assert.equal(game.bestScore, 100);
  assert.equal(game.avgErrors, 1.5);
  assert.equal(game.passRate, 1 / 3);
  assert.equal(game.specs[0].avgDurationMs, 20_000);
});

test('空数据也返回完整的零值结构', () => {  const stats = computeAdminStats({ players: [], rounds: [], days: 3, now });
  assert.equal(stats.totals.players, 0);
  assert.equal(stats.totals.rounds, 0);
  assert.equal(stats.totals.lastActivityAt, null);
  assert.equal(stats.daily.length, 3);
  assert.deepEqual(stats.games, []);
  assert.deepEqual(stats.recent, []);
});
