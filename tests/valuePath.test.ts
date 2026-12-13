import assert from 'node:assert/strict';
import test from 'node:test';

import {
  applyOperation,
  cellKey,
  createLevel,
  GRID_SIZES,
  isAdjacent,
  meetsValuePathTarget,
  pathScore,
  sameCell,
  type ValuePathLevel,
} from '../src/games/value-path/engine.ts';
import { OPERATION_LEVEL_BANK } from '../src/games/value-path/operationLevels.ts';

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

function asLevel(template: (typeof OPERATION_LEVEL_BANK)[4][number]): ValuePathLevel {
  return {
    ...template,
    start: { ...template.start },
    end: { ...template.end },
    operators: template.operators.map((row) => [...row]),
    operands: template.operands.map((row) => [...row]),
    solution: template.solution.map((cell) => ({ ...cell })),
  };
}

test('支持 4×4 / 5×5 / 6×6，并准备了带运算符的多套题', () => {
  assert.deepEqual([...GRID_SIZES], [4, 5, 6]);
  for (const size of GRID_SIZES) {
    assert.ok(OPERATION_LEVEL_BANK[size].length >= 6);
    for (const level of OPERATION_LEVEL_BANK[size]) {
      assert.equal(level.size, size);
      assert.equal(level.operators.length, size);
      assert.equal(level.operands.length, size);
      let multiply = 0;
      let divide = 0;
      for (let row = 0; row < size; row += 1) {
        for (let col = 0; col < size; col += 1) {
          const cell = { row, col };
          if (
            sameCell(cell, level.start) ||
            sameCell(cell, level.end)
          ) {
            continue;
          }
          assert.ok(['+', '−', '×', '÷'].includes(level.operators[row][col]));
          assert.ok(level.operands[row][col] > 0);
          if (level.operators[row][col] === '×') multiply += 1;
          if (level.operators[row][col] === '÷') divide += 1;
        }
      }
      assert.ok(multiply >= 1, '每道题至少有一个乘法格');
      assert.ok(divide >= 1, '每道题至少有一个除法格');
    }
  }
});

test('运算规则：加减乘除都能作用于当前收益', () => {
  assert.equal(applyOperation(5, '+', 3), 8);
  assert.equal(applyOperation(5, '−', 3), 2);
  assert.equal(applyOperation(5, '×', 3), 15);
  assert.equal(applyOperation(6, '÷', 3), 2);
  assert.equal(applyOperation(6, '÷', 0), 6);
});

test('每套题的答案路径连续、不重复，分数等于记录的最优值', () => {
  for (const size of GRID_SIZES) {
    for (const template of OPERATION_LEVEL_BANK[size]) {
      const level = asLevel(template);
      assert.ok(level.solution.length >= 4);
      assert.ok(sameCell(level.solution[0], level.start));
      assert.ok(sameCell(level.solution[level.solution.length - 1], level.end));
      const ids = level.solution.map(cellKey);
      assert.equal(new Set(ids).size, ids.length);
      for (let index = 1; index < level.solution.length; index += 1) {
        assert.ok(isAdjacent(level.solution[index - 1], level.solution[index]));
      }
      assert.ok(Math.abs(pathScore(level, level.solution) - level.optimalScore) < 0.001);
      assert.ok(level.optimalScore > 0);
    }
  }
});

test('收益达到最优收益的 75% 即通关', () => {
  assert.equal(meetsValuePathTarget(100, 100), true);
  assert.equal(meetsValuePathTarget(75, 100), true);
  assert.equal(meetsValuePathTarget(74, 100), false);
  assert.equal(meetsValuePathTarget(15, 20), true);
  assert.equal(meetsValuePathTarget(14, 20), false);
  assert.equal(meetsValuePathTarget(0, 0), true);
});

test('小规格每局现场随机生成，起始点、运算符和数字都会变化', () => {
  const random = seeded(2026);
  const signatures = new Set<string>();
  for (let round = 0; round < 24; round += 1) {
    for (const size of [4, 5] as const) {
      const level = createLevel(size, random);
      assert.equal(level.size, size);
      assert.ok(Math.abs(pathScore(level, level.solution) - level.optimalScore) < 0.001);
      signatures.add(
        JSON.stringify({
          size,
          start: level.start,
          end: level.end,
          operators: level.operators,
          operands: level.operands,
        }),
      );
    }
  }
  assert.ok(signatures.size >= 16, '小规格应产生足够多的不同关卡');

  const first = createLevel(4, random);
  const second = createLevel(4, random);
  first.operators[0][0] = 'TEST';
  assert.notEqual(second.operators[0][0], 'TEST');
});
