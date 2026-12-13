import assert from 'node:assert/strict';
import test from 'node:test';

import {
  clampNonogramSize,
  cluesForLine,
  createEmptyGrid,
  createPuzzle,
  isSolved,
  lineStatus,
  NONOGRAM_MAX,
  NONOGRAM_MIN,
} from '../src/games/nonogram/engine.ts';

function seeded(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let value = state;
    value = Math.imul(value ^ (value >>> 15), value | 1);
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };
}

test('连续段线索计算正确', () => {
  assert.deepEqual(cluesForLine([false, false]), [0]);
  assert.deepEqual(cluesForLine([true, true, false, true]), [2, 1]);
  assert.deepEqual(cluesForLine([false, true, false, true, true, true]), [1, 3]);
  assert.deepEqual(cluesForLine([]), [0]);
});

test('长宽都限制在 6–10 之间', () => {
  assert.equal(NONOGRAM_MIN, 6);
  assert.equal(NONOGRAM_MAX, 10);
  assert.equal(clampNonogramSize(1), 6);
  assert.equal(clampNonogramSize(6), 6);
  assert.equal(clampNonogramSize(10), 10);
  assert.equal(clampNonogramSize(30), 10);
});

test('生成的题目尺寸、线索与解一致', () => {
  for (let width = 6; width <= 10; width += 1) {
    for (let height = 6; height <= 10; height += 1) {
      const puzzle = createPuzzle(width, height, seeded(width * 97 + height));
      assert.equal(puzzle.width, width);
      assert.equal(puzzle.height, height);
      assert.equal(puzzle.solution.length, height);
      assert.equal(puzzle.solution[0].length, width);
      assert.equal(puzzle.rowClues.length, height);
      assert.equal(puzzle.colClues.length, width);
      assert.equal(isSolved(puzzle.solution, puzzle.rowClues, puzzle.colClues), true);
      for (const row of puzzle.solution) {
        assert.ok(row.some(Boolean), '每行至少有一个涂黑格');
      }
      for (let column = 0; column < width; column += 1) {
        assert.ok(puzzle.solution.some((row) => row[column]), '每列至少有一个涂黑格');
      }
    }
  }
});

test('空盘和错误图案不算完成', () => {
  const puzzle = createPuzzle(8, 7, seeded(2026));
  assert.equal(isSolved(createEmptyGrid(puzzle.width, puzzle.height), puzzle.rowClues, puzzle.colClues), false);
  const wrong = createEmptyGrid(puzzle.width, puzzle.height);
  wrong[0][0] = true;
  assert.equal(isSolved(wrong, puzzle.rowClues, puzzle.colClues), false);
});

test('行列线索状态会区分完成、仍可解和已冲突', () => {
  assert.equal(lineStatus([true, true, false, false], [2]), 'correct');
  assert.equal(lineStatus([false, true, false, false], [2]), 'pending');
  assert.equal(lineStatus([true, false, true, false], [2]), 'wrong');
  assert.equal(lineStatus([false, false, false], [0]), 'correct');
  assert.equal(lineStatus([true, false, false], [0]), 'wrong');
});

test('同一随机序列可以复现题目', () => {
  const first = createPuzzle(7, 9, seeded(42));
  const second = createPuzzle(7, 9, seeded(42));
  assert.deepEqual(first.solution, second.solution);
  assert.deepEqual(first.rowClues, second.rowClues);
  assert.deepEqual(first.colClues, second.colClues);
});
