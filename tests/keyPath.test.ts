import assert from 'node:assert/strict';
import test from 'node:test';

import {
  BOMBS_BY_SIZE,
  cellKey,
  createLevel,
  GRID_SIZES,
  isAdjacent,
  KEYS_BY_SIZE,
  sameCell,
} from '../src/games/key-path/engine.ts';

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

test('4×4 / 5×5 / 6×6 分别生成 3 / 4 / 5 把钥匙', () => {
  assert.deepEqual([...GRID_SIZES], [4, 5, 6]);
  assert.equal(KEYS_BY_SIZE[4], 3);
  assert.equal(KEYS_BY_SIZE[5], 4);
  assert.equal(KEYS_BY_SIZE[6], 5);
  assert.equal(BOMBS_BY_SIZE[4], 2);
});

test('每局起点、终点、钥匙、炸弹互不重叠且数量正确', () => {
  for (const size of GRID_SIZES) {
    const random = seeded(900 + size);
    for (let round = 0; round < 100; round += 1) {
      const level = createLevel(size, random);
      assert.equal(level.size, size);
      assert.equal(level.keys.length, KEYS_BY_SIZE[size]);
      assert.equal(level.bombs.length, BOMBS_BY_SIZE[size]);
      const all = [level.start, level.end, ...level.keys, ...level.bombs].map(cellKey);
      assert.equal(new Set(all).size, all.length, '所有特殊格子必须唯一');
      for (const cell of [level.start, level.end, ...level.keys, ...level.bombs]) {
        assert.ok(cell.row >= 0 && cell.row < size);
        assert.ok(cell.col >= 0 && cell.col < size);
      }
      const quadrantOf = (cell: { row: number; col: number }) =>
        (cell.row < size / 2 ? 0 : 2) + (cell.col < size / 2 ? 0 : 1);
      assert.ok(
        new Set(level.keys.map(quadrantOf)).size >= 3,
        '钥匙至少分布在三个不同象限',
      );
      assert.equal(
        new Set(level.bombs.map(quadrantOf)).size,
        Math.min(4, level.bombs.length),
        '炸弹应分散在不同象限',
      );
      for (const bomb of level.bombs) {
        const nearestKey = Math.min(
          ...level.keys.map((key) =>
            Math.max(Math.abs(key.row - bomb.row), Math.abs(key.col - bomb.col)),
          ),
        );
        assert.ok(nearestKey <= 3, '炸弹应靠近钥匙、与钥匙交错分布');
      }
      for (let first = 0; first < level.keys.length; first += 1) {
        for (let second = first + 1; second < level.keys.length; second += 1) {
          const a = level.keys[first];
          const b = level.keys[second];
          const chebyshev = Math.max(Math.abs(a.row - b.row), Math.abs(a.col - b.col));
          assert.ok(
            chebyshev >= (size === 4 ? 3 : 2),
            '钥匙需要尽量分散，4×4 棋盘至少隔两格',
          );
        }
      }
    }
  }
});

test('生成时附带的解路径连续、无重复、避开炸弹并经过全部钥匙', () => {
  for (const size of GRID_SIZES) {
    const random = seeded(300 + size);
    for (let round = 0; round < 100; round += 1) {
      const level = createLevel(size, random);
      const path = level.solution;
      assert.ok(path.length >= KEYS_BY_SIZE[size] + 2);
      assert.ok(sameCell(path[0], level.start));
      assert.ok(sameCell(path[path.length - 1], level.end));
      const ids = path.map(cellKey);
      assert.equal(new Set(ids).size, ids.length, '路径不能重复经过同一格');
      for (let index = 1; index < path.length; index += 1) {
        assert.ok(isAdjacent(path[index - 1], path[index]));
      }
      const keys = new Set(level.keys.map(cellKey));
      for (const key of keys) assert.ok(ids.includes(key), '解路径必须经过每把钥匙');
      const bombs = new Set(level.bombs.map(cellKey));
      for (const cell of ids) assert.ok(!bombs.has(cell), '解路径不能碰炸弹');
    }
  }
});

test('格子邻接判断只认上下左右', () => {
  assert.equal(isAdjacent({ row: 1, col: 1 }, { row: 1, col: 2 }), true);
  assert.equal(isAdjacent({ row: 1, col: 1 }, { row: 2, col: 1 }), true);
  assert.equal(isAdjacent({ row: 1, col: 1 }, { row: 2, col: 2 }), false);
  assert.equal(isAdjacent({ row: 1, col: 1 }, { row: 1, col: 1 }), false);
});
