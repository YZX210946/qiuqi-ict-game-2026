import assert from 'node:assert/strict';
import test from 'node:test';

import {
  MAX_ROUNDS,
  appendRound,
  normalizeRoundList,
  normalizeRoundRecord,
  type RoundRecord,
} from '../src/lib/rounds.ts';

function sample(overrides: Partial<RoundRecord> = {}): RoundRecord {
  return {
    gameId: 'schulte',
    at: 1_700_000_000_000,
    durationMs: 30_000,
    outcome: 'passed',
    ...overrides,
  };
}

test('合法记录会被保留，可选字段原样归一化', () => {
  const record = normalizeRoundRecord({
    gameId: ' schulte ',
    at: 1_700_000_000_000,
    durationMs: 30_500.8,
    outcome: 'passed',
    score: 25,
    correct: 25,
    errors: 1,
    maxCombo: 9,
    spec: ' 25 数字 · 星形 ',
    mode: 'campaign',
  });
  assert.ok(record);
  assert.equal(record.gameId, 'schulte');
  assert.equal(record.durationMs, 30_500.8);
  assert.equal(record.score, 25);
  assert.equal(record.errors, 1);
  assert.equal(record.maxCombo, 9);
  assert.equal(record.spec, '25 数字 · 星形');
  assert.equal(record.mode, 'campaign');
});

test('损坏或缺失关键字段的记录会被丢弃', () => {
  assert.equal(normalizeRoundRecord(null), null);
  assert.equal(normalizeRoundRecord({}), null);
  assert.equal(normalizeRoundRecord({ gameId: '', at: 1, durationMs: 1 }), null);
  assert.equal(normalizeRoundRecord({ gameId: 'schulte', at: 0, durationMs: 1 }), null);
  assert.equal(normalizeRoundRecord({ gameId: 'schulte', at: 'oops' }), null);
});

test('未知结果与超长时长会被安全收敛', () => {
  const record = normalizeRoundRecord({
    gameId: 'schulte',
    at: 1,
    durationMs: -50,
    outcome: 'weird',
  });
  assert.ok(record);
  assert.equal(record.outcome, 'ended');
  assert.equal(record.durationMs, 0);

  const long = normalizeRoundRecord({
    gameId: 'schulte',
    at: 1,
    durationMs: 10 * 60 * 60 * 1000,
    outcome: 'passed',
  });
  assert.ok(long);
  assert.equal(long.durationMs, 6 * 60 * 60 * 1000);
});

test('列表会过滤坏数据并按时间升序', () => {
  const list = normalizeRoundList([
    sample({ at: 3000 }),
    null,
    sample({ at: 1000 }),
    { gameId: 'x' },
    sample({ at: 2000 }),
  ]);
  assert.deepEqual(
    list.map((item) => item.at),
    [1000, 2000, 3000],
  );
  assert.deepEqual(normalizeRoundList('nope'), []);
});

test('追加记录只保留最近的若干条', () => {
  const rounds = [sample({ at: 1 }), sample({ at: 2 })];
  const next = appendRound(rounds, sample({ at: 3 }), 2);
  assert.deepEqual(
    next.map((item) => item.at),
    [2, 3],
  );
  assert.equal(appendRound([], sample(), MAX_ROUNDS).length, 1);
});
