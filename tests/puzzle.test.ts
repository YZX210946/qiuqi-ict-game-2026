import assert from 'node:assert/strict';
import test from 'node:test';

import {
  canMove,
  createSolvedBoard,
  getBlankIndex,
  isSolvable,
  isSolved,
  moveTile,
  neighborsOf,
  PUZZLE_SIZES,
  shuffleBoard,
  tileCount,
} from '../src/games/sliding-puzzle/engine.ts';
import {
  GAME_THEMES as PUZZLE_THEMES,
  gameThemeById as puzzleThemeById,
  normalizeGameThemeId as normalizePuzzleThemeId,
} from '../src/games/gameThemes.ts';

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

test('3×3、4×4、5×5 的初始棋盘都是已完成的', () => {
  for (const size of PUZZLE_SIZES) {
    const board = createSolvedBoard(size);
    assert.equal(board.length, tileCount(size));
    assert.equal(board[board.length - 1], 0);
    assert.ok(isSolved(board, size));
    assert.ok(isSolvable(board, size));
  }
});

test('只有与空格相邻的拼图块可以移动', () => {
  const board = createSolvedBoard(4);
  // 空格在右下角，左侧 14 和上方 11 可以移动
  assert.ok(canMove(board, 14, 4));
  assert.ok(canMove(board, 11, 4));
  assert.equal(canMove(board, 10, 4), false);
  assert.equal(canMove(board, 0, 4), false);
  assert.equal(canMove(board, 15, 4), false);
  assert.equal(canMove(board, -1, 4), false);
  assert.equal(canMove(board, 99, 4), false);

  const moved = moveTile(board, 14, 4);
  assert.ok(moved);
  assert.equal(moved![15], 15);
  assert.equal(moved![14], 0);
  assert.equal(getBlankIndex(moved!), 14);
});

test('相邻的索引关系符合对应阶数', () => {
  assert.deepEqual(neighborsOf(0, 4).sort((a, b) => a - b), [1, 4]);
  assert.deepEqual(neighborsOf(5, 4).sort((a, b) => a - b), [1, 4, 6, 9]);
  assert.deepEqual(neighborsOf(15, 4).sort((a, b) => a - b), [11, 14]);

  assert.deepEqual(neighborsOf(0, 3).sort((a, b) => a - b), [1, 3]);
  assert.deepEqual(neighborsOf(4, 3).sort((a, b) => a - b), [1, 3, 5, 7]);
});

test('3×3、4×4、5×5 随机打乱后一定可解、未完成且包含全部拼图块', () => {
  for (const size of PUZZLE_SIZES) {
    const random = seeded(2026 + size);
    for (let round = 0; round < 40; round += 1) {
      const board = shuffleBoard(size, random);
      assert.equal(board.length, tileCount(size));
      assert.equal(board.filter((value) => value === 0).length, 1);
      assert.deepEqual(
        [...board].sort((a, b) => a - b),
        Array.from({ length: tileCount(size) }, (_, index) => index),
      );
      assert.equal(isSolved(board, size), false, '打乱后不应直接完成');
      assert.ok(isSolvable(board, size), '随机游走生成的棋盘一定可解');
      assert.equal(board.filter((value) => value !== 0).length, tileCount(size) - 1);
    }
  }
});

test('滑动一次再滑回来会回到原状', () => {
  for (const size of PUZZLE_SIZES) {
    const board = shuffleBoard(size, seeded(7 + size));
    const blank = getBlankIndex(board);
    const target = neighborsOf(blank, size)[0];
    const moved = moveTile(board, target, size);
    assert.ok(moved);
    const restored = moveTile(moved!, blank, size);
    assert.ok(restored);
    assert.deepEqual(restored, board);
  }
});

test('不可解棋盘会被识别出来', () => {
  const board = createSolvedBoard(3);
  [board[0], board[1]] = [board[1], board[0]];
  assert.equal(isSolved(board, 3), false);
  assert.equal(isSolvable(board, 3), false);
});

test('尺寸与拼图块数按阶数变化', () => {
  assert.deepEqual([...PUZZLE_SIZES], [3, 4, 5]);
  assert.equal(tileCount(3), 9);
  assert.equal(tileCount(4), 16);
  assert.equal(tileCount(5), 25);
});

test('拼图提供多种配色，数字方块都有分界线', () => {
  assert.equal(PUZZLE_THEMES.length, 4);
  assert.equal(new Set(PUZZLE_THEMES.map((theme) => theme.id)).size, 4);
  for (const theme of PUZZLE_THEMES) {
    assert.ok(theme.line.length > 0, '每个主题都要有方块分界线颜色');
    assert.notEqual(theme.tile, theme.board);
    assert.notEqual(theme.text, theme.tile);
    assert.equal(puzzleThemeById(theme.id).label, theme.label);
  }
  assert.equal(normalizePuzzleThemeId('sky'), 'sky');
  assert.equal(normalizePuzzleThemeId('unknown'), 'ivory');
  assert.equal(normalizePuzzleThemeId(null), 'ivory');
});
