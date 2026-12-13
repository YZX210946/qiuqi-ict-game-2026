import assert from 'node:assert/strict';
import test from 'node:test';

import {
  DEFAULT_COLOR_RECORD,
  isBetterPuzzleTime,
  mergeColorRecord,
  mergePuzzleRecord,
  normalizeColorRecord,
  normalizePuzzleRecord,
  type PuzzleRecord,
} from '../src/lib/records.ts';

test('颜色最佳题数只增不减', () => {
  assert.deepEqual(mergeColorRecord(DEFAULT_COLOR_RECORD, 0), { bestCount: 0 });
  assert.deepEqual(mergeColorRecord(DEFAULT_COLOR_RECORD, 8), { bestCount: 8 });
  assert.deepEqual(mergeColorRecord({ bestCount: 8 }, 12), { bestCount: 12 });
  assert.deepEqual(mergeColorRecord({ bestCount: 8 }, 3), { bestCount: 8 });
});

test('第一次完成拼图就是当前最佳', () => {
  assert.equal(isBetterPuzzleTime(null, 90_000), true);
  const record = mergePuzzleRecord(null, 90_000, 42);
  assert.deepEqual(record, { bestTimeMs: 90_000, bestMoves: 42, plays: 1 });
});

test('更快的成绩才会刷新拼图最佳', () => {
  const previous: PuzzleRecord = { bestTimeMs: 90_000, bestMoves: 42, plays: 2 };
  assert.equal(isBetterPuzzleTime(previous, 88_000), true);
  assert.equal(isBetterPuzzleTime(previous, 90_000), false);
  assert.equal(isBetterPuzzleTime(previous, 120_000), false);

  assert.deepEqual(mergePuzzleRecord(previous, 88_000, 38), {
    bestTimeMs: 88_000,
    bestMoves: 38,
    plays: 3,
  });
});

test('更慢的成绩只增加游玩次数', () => {
  const previous: PuzzleRecord = { bestTimeMs: 90_000, bestMoves: 42, plays: 6 };
  assert.deepEqual(mergePuzzleRecord(previous, 120_000, 60), {
    bestTimeMs: 90_000,
    bestMoves: 42,
    plays: 7,
  });
});

test('损坏的本地记录会被安全归一化', () => {
  assert.deepEqual(normalizeColorRecord(null), { bestCount: 0 });
  assert.deepEqual(normalizeColorRecord({ bestCount: -4 }), { bestCount: 0 });
  assert.deepEqual(normalizeColorRecord({ bestCount: '7' }), { bestCount: 7 });
  assert.deepEqual(normalizeColorRecord({ bestLevel: 9 }), { bestCount: 9 });

  assert.equal(normalizePuzzleRecord(null), null);
  assert.equal(normalizePuzzleRecord({ bestTimeMs: 'oops' }), null);
  assert.deepEqual(normalizePuzzleRecord({ bestTimeMs: 5000, bestMoves: 0, plays: 0 }), {
    bestTimeMs: 5000,
    bestMoves: 1,
    plays: 1,
  });
});
