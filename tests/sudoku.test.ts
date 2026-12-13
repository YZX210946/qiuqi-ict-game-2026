import assert from 'node:assert/strict';
import test from 'node:test';

import {
  createPuzzle,
  createSolvedBoard,
  findConflicts,
  isSolved,
  randomSudokuSize,
  type Grid,
} from '../src/games/sudoku/engine.ts';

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

function checkLatin(square: number[][]): void {
  const size = square.length;
  const expected = Array.from({ length: size }, (_, index) => index + 1).join(',');
  for (let row = 0; row < size; row += 1) {
    const values = [...square[row]].sort((a, b) => a - b);
    assert.equal(values.join(','), expected, `第 ${row} 行`);
  }
  for (let column = 0; column < size; column += 1) {
    const values = square.map((row) => row[column]).sort((a, b) => a - b);
    assert.equal(values.join(','), expected, `第 ${column} 列`);
  }
}

test('生成的完整盘面满足每行每列 1–size 各一次', () => {
  for (let size = 4; size <= 8; size += 1) {
    for (let seed = 1; seed <= 20; seed += 1) {
      checkLatin(createSolvedBoard(size, seeded(seed * 97 + size)));
    }
  }
});

test('随机盘面大小始终在 4×4 到 8×8 之间', () => {
  const random = seeded(31);
  const sizes = new Set<number>();
  for (let index = 0; index < 300; index += 1) {
    const size = randomSudokuSize(random);
    assert.ok(size >= 4 && size <= 8);
    sizes.add(size);
  }
  assert.equal(sizes.size, 5);
});

test('题目至少有一个解：挖空后的提示数字不冲突且每行每列仍有线索', () => {
  for (let size = 4; size <= 8; size += 1) {
    for (let seed = 1; seed <= 15; seed += 1) {
      const board = createPuzzle(size, seeded(seed * 53 + size));
      assert.equal(board.size, size);
      assert.equal(board.cells.length, size);
      const conflicts = findConflicts(board.cells);
      for (const row of board.cells) {
        for (const cell of row) {
          assert.ok(cell.given || cell.value === 0);
          if (cell.given) assert.ok(cell.value >= 1 && cell.value <= size);
        }
      }
      assert.ok(conflicts.every((row) => row.every((conflict) => !conflict)));
      for (let row = 0; row < size; row += 1) {
        assert.ok(board.cells[row].some((cell) => cell.given), `第 ${row} 行没有线索`);
      }
      for (let column = 0; column < size; column += 1) {
        assert.ok(
          board.cells.some((row) => row[column].given),
          `第 ${column} 列没有线索`,
        );
      }
    }
  }
});

test('行列重复会被标红，完整合法盘面视为完成', () => {
  const solved = createSolvedBoard(4, seeded(11));
  const cells: Grid = solved.map((row) => row.map((value) => ({ value, given: true })));
  assert.equal(isSolved(cells), true);

  cells[0][1] = { ...cells[0][0] };
  const conflicts = findConflicts(cells);
  assert.equal(conflicts[0][0], true);
  assert.equal(conflicts[0][1], true);
  assert.equal(isSolved(cells), false);
});

test('有空格的盘面不算完成', () => {
  const board = createPuzzle(5, seeded(9));
  assert.equal(isSolved(board.cells), false);
});

test('固定随机序列可以复现同一道题', () => {
  const first = createPuzzle(6, seeded(2026));
  const second = createPuzzle(6, seeded(2026));
  assert.deepEqual(first.cells, second.cells);
});
