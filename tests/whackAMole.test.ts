import assert from 'node:assert/strict';
import test from 'node:test';

import {
  HOLE_COUNT,
  isSlowSpawn,
  moleDuration,
  pickHole,
  ROUND_MS,
  spawnDelay,
} from '../src/games/whack-a-mole/engine.ts';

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

test('九个洞、30 秒一局', () => {
  assert.equal(HOLE_COUNT, 9);
  assert.equal(ROUND_MS, 30_000);
});

test('时间越久，地鼠停留越短但仍在合理范围', () => {
  assert.ok(moleDuration(0) > moleDuration(ROUND_MS));
  assert.ok(moleDuration(ROUND_MS) >= 400);
  assert.ok(moleDuration(0) <= 620);
});

test('会混入明显更慢的地鼠', () => {
  assert.ok(moleDuration(0, true) > moleDuration(0) * 1.5);
  assert.ok(moleDuration(ROUND_MS, true) > moleDuration(ROUND_MS));
  assert.ok(moleDuration(ROUND_MS, true) >= 750);
  assert.equal(isSlowSpawn(0), true);
  assert.equal(isSlowSpawn(4), true);
  assert.equal(isSlowSpawn(1), false);
  assert.equal(isSlowSpawn(7), false);
});

test('地鼠刷新间隔随游戏进行缩短', () => {
  const random = seeded(1);
  const early: number[] = [];
  const late: number[] = [];
  for (let index = 0; index < 80; index += 1) {
    early.push(spawnDelay(0, random));
    late.push(spawnDelay(ROUND_MS, random));
  }
  const average = (values: number[]) => values.reduce((sum, value) => sum + value, 0) / values.length;
  assert.ok(average(early) > average(late));
  assert.ok(Math.min(...late) >= 170);
});

test('选洞时不会选中已经冒出地鼠的洞', () => {
  const random = seeded(42);
  for (let round = 0; round < 120; round += 1) {
    const active = [0, 1, 2, 3, 4, 5, 6, 7].slice(0, Math.floor(random() * 8));
    const hole = pickHole(active, random);
    assert.ok(hole !== null);
    assert.ok(!active.includes(hole!));
  }
  assert.equal(pickHole(Array.from({ length: HOLE_COUNT }, (_, index) => index)), null);
});
