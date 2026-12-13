import assert from 'node:assert/strict';
import test from 'node:test';

import {
  attentionResultMessage,
  BALL_COLORS,
  BALL_COUNT,
  BALL_MAX_OPTIONS,
  ballsForRender,
  changeAppearance,
  createBalls,
  ROUND_MS,
  separateBalls,
  spawnBall,
  stepBalls,
  withRandomVelocity,
} from '../src/games/attention-ball/engine.ts';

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

const BOX = 360;

test('初始生成 10 颗小球，恰好一颗目标颜色不同，且都在框内', () => {
  const random = seeded(2026);
  for (let round = 0; round < 80; round += 1) {
    const balls = createBalls(BOX, random);
    assert.equal(balls.length, BALL_COUNT);
    assert.equal(balls.filter((ball) => ball.isTarget).length, 1);
    const target = balls.find((ball) => ball.isTarget)!;
    const others = balls.filter((ball) => !ball.isTarget);
    assert.ok(others.every((ball) => ball.color === others[0].color));
    assert.notEqual(target.color, others[0].color);
    for (const ball of balls) {
      assert.ok(ball.x - ball.r >= 0 && ball.x + ball.r <= BOX);
      assert.ok(ball.y - ball.r >= 0 && ball.y + ball.r <= BOX);
    }
  }
});

test('开始移动后速度不为零，但目标身份保持不变', () => {
  const balls = withRandomVelocity(createBalls(BOX, seeded(12)), seeded(21));
  assert.ok(balls.every((ball) => Math.hypot(ball.vx, ball.vy) > 0));
  assert.equal(balls.filter((ball) => ball.isTarget).length, 1);
});

test('连续推进后小球仍在方框内，反弹不会越界', () => {
  let balls = withRandomVelocity(createBalls(BOX, seeded(7)), seeded(8));
  const targetId = balls.find((ball) => ball.isTarget)!.id;
  for (let frame = 0; frame < 2400; frame += 1) {
    balls = stepBalls(balls, 1 / 60, BOX);
    for (const ball of balls) {
      assert.ok(Number.isFinite(ball.x) && Number.isFinite(ball.y));
      assert.ok(ball.x - ball.r >= -0.001 && ball.x + ball.r <= BOX + 0.001);
      assert.ok(ball.y - ball.r >= -0.001 && ball.y + ball.r <= BOX + 0.001);
    }
  }
  assert.equal(balls.find((ball) => ball.isTarget)!.id, targetId);
});

test('途中只改变颜色或大小中的一项，身份仍然不变', () => {
  const before = withRandomVelocity(createBalls(BOX, seeded(33)), seeded(44));
  const after = changeAppearance(before, BOX, seeded(55));
  assert.equal(after.filter((ball) => ball.isTarget).length, 1);
  assert.ok(after.every((ball) => BALL_COLORS.includes(ball.color)));
  assert.ok(after.every((ball) => ball.r >= 11 && ball.r <= 23));
  assert.ok(after.some((ball, index) => ball.color !== before[index].color));
  for (let index = 0; index < after.length; index += 1) {
    const colorChanged = after[index].color !== before[index].color;
    const sizeChanged = Math.abs(after[index].r - before[index].r) > 0.001;
    assert.notEqual(colorChanged, sizeChanged, '颜色和大小不能同时变化');
  }
  assert.equal(ROUND_MS, 20_000);
});

test('中途新增的小球落在空白处，不与已有小球重叠', () => {
  assert.deepEqual(
    [...BALL_MAX_OPTIONS],
    Array.from({ length: 15 }, (_, index) => index + 10),
  );
  const random = seeded(711);
  let balls = createBalls(BOX, random);
  for (let index = 0; index < 8; index += 1) {
    const next = spawnBall(balls, BOX, 100 + index, random);
    assert.ok(next, '空间足够时应能生成新球');
    for (const other of balls) {
      const distance = Math.hypot(next.x - other.x, next.y - other.y);
      assert.ok(
        distance >= next.r + other.r + 5.9,
        '新球不能和其他小球重叠',
      );
    }
    assert.ok(next.x - next.r >= 0 && next.x + next.r <= BOX);
    assert.ok(next.y - next.r >= 0 && next.y + next.r <= BOX);
    balls = [...balls, next];
  }
  assert.equal(balls.filter((ball) => ball.isTarget).length, 1);
});

test('同色小球不会重叠，目标球永远位于最上层', () => {
  const random = seeded(8801);
  let balls = withRandomVelocity(createBalls(BOX, random), random);
  for (let frame = 0; frame < 900; frame += 1) {
    balls = stepBalls(balls, 1 / 60, BOX, random);
    if (frame % 120 === 0) balls = changeAppearance(balls, BOX, random);
    for (let first = 0; first < balls.length; first += 1) {
      for (let second = first + 1; second < balls.length; second += 1) {
        const a = balls[first];
        const b = balls[second];
        if (a.color !== b.color) continue;
        const distance = Math.hypot(a.x - b.x, a.y - b.y);
        assert.ok(
          distance >= a.r + b.r - 0.2,
          `第 ${frame} 帧同色小球重叠：${distance} < ${a.r + b.r}`,
        );
      }
    }
  }

  const base = balls[0];
  const renderOrder = ballsForRender([
    { ...base, id: 901, r: 9, color: '#111111', isTarget: true },
    { ...base, id: 902, r: 22, color: '#222222', isTarget: false },
    { ...base, id: 903, r: 14, color: '#333333', isTarget: false },
  ]);
  assert.deepEqual(
    renderOrder.map((ball) => ball.r),
    [22, 14, 9],
  );
  assert.equal(renderOrder[renderOrder.length - 1].isTarget, true);
});

test('结算文案按小球数量分组', () => {
  assert.equal(attentionResultMessage(10, true), '找对了，有点实力。');
  assert.equal(attentionResultMessage(16, false), '还得练。');
  assert.equal(attentionResultMessage(17, true), '没错，厉害。');
  assert.equal(attentionResultMessage(21, false), '确实有点难。');
  assert.equal(attentionResultMessage(22, true), '这都行，高手啊。');
  assert.equal(attentionResultMessage(24, false), '已经很厉害了。');
});

test('冻结时会把重叠的小球分开，且目标身份不变', () => {
  const random = seeded(91);
  for (let round = 0; round < 60; round += 1) {
    const crowded = changeAppearance(
      createBalls(BOX, random).map((ball) => ({ ...ball, x: BOX / 2, y: BOX / 2 })),
      BOX,
      random,
    );
    const separated = separateBalls(crowded, BOX);
    assert.equal(separated.filter((ball) => ball.isTarget).length, 1);
    for (const ball of separated) {
      assert.ok(ball.x - ball.r >= -0.001 && ball.x + ball.r <= BOX + 0.001);
      assert.ok(ball.y - ball.r >= -0.001 && ball.y + ball.r <= BOX + 0.001);
    }
    for (let i = 0; i < separated.length; i += 1) {
      for (let j = i + 1; j < separated.length; j += 1) {
        const first = separated[i];
        const second = separated[j];
        const distance = Math.hypot(second.x - first.x, second.y - first.y);
        assert.ok(
          distance >= first.r + second.r + 5.8,
          `第 ${round} 轮 ${first.id}/${second.id} 仍然重叠`,
        );
      }
    }
  }
});
