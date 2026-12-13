import assert from 'node:assert/strict';
import test from 'node:test';

import {
  buttonSetSignature,
  challengeMemory,
  COLOR_PALETTE,
  getLevelChallenge,
  REACTION_MS,
  type ChallengeMemory,
  type ColorChallenge,
} from '../src/games/color-match/levels.ts';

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

test('颜色库固定为红橙黄绿蓝紫黑 7 种', () => {
  assert.deepEqual(
    COLOR_PALETTE.map((color) => color.label),
    ['红', '橙', '黄', '绿', '蓝', '紫', '黑'],
  );
  assert.deepEqual(
    COLOR_PALETTE.map((color) => color.id),
    ['red', 'orange', 'yellow', 'green', 'blue', 'purple', 'black'],
  );
  for (const color of COLOR_PALETTE) {
    assert.equal(color.textHex, color.hex, '文字颜色应与按钮颜色完全一致');
  }
});

test('每关按钮数量在 2–6 之间，颜色互不重复，正确答案指向文字颜色', () => {
  const random = seeded(2026);
  for (let index = 0; index < 400; index += 1) {
    const challenge = getLevelChallenge((index % 40) + 1, random);
    assert.ok(
      challenge.buttons.length >= 2 && challenge.buttons.length <= 6,
      `按钮数量 ${challenge.buttons.length}`,
    );
    const ids = challenge.buttons.map((color) => color.id);
    assert.equal(new Set(ids).size, ids.length, '同一关按钮颜色不能重复');
    assert.equal(challenge.buttons[challenge.answerIndex].id, challenge.prompt.id);
    assert.ok(challenge.answerIndex >= 0 && challenge.answerIndex < ids.length);
  }
});

test('文字颜色不是黑色，一定能在按钮中找到，也不会和文字描述的颜色相同', () => {
  const random = seeded(8831);
  for (let index = 0; index < 300; index += 1) {
    const challenge = getLevelChallenge((index % 40) + 1, random);
    assert.notEqual(challenge.promptColor.id, 'black');
    assert.notEqual(challenge.promptColor.id, challenge.prompt.id);
    assert.notEqual(challenge.promptColor.textHex, COLOR_PALETTE[6].textHex);
    assert.ok(
      challenge.buttons.some((color) => color.id === challenge.promptColor.id),
      '字体颜色必须对应下方某个按钮',
    );
  }
});

test('连续两关的按钮数量一定不同，颜色组合也随之不同', () => {
  for (let seed = 1; seed <= 60; seed += 1) {
    const random = seeded(seed * 7919);
    let previous: ColorChallenge | undefined;
    let memory: ChallengeMemory | undefined;
    for (let level = 1; level <= 30; level += 1) {
      const challenge = getLevelChallenge(level, random, memory);
      if (previous) {
        assert.notEqual(
          challenge.buttons.length,
          previous.buttons.length,
          `seed ${seed} level ${level}`,
        );
        assert.notEqual(
          buttonSetSignature(challenge.buttons.map((color) => color.id)),
          buttonSetSignature(previous.buttons.map((color) => color.id)),
        );
      }
      previous = challenge;
      memory = challengeMemory(challenge, memory);
    }
  }
});

test('按钮数量 2 和 6 都会出现', () => {
  const random = seeded(14);
  const counts = new Set<number>();
  for (let index = 0; index < 400; index += 1) {
    counts.add(getLevelChallenge((index % 40) + 1, random).buttons.length);
  }
  assert.ok(counts.has(2));
  assert.ok(counts.has(6));
});

test('同一随机序列可以复现同一道题', () => {
  const first = getLevelChallenge(7, seeded(42));
  const second = getLevelChallenge(7, seeded(42));
  assert.equal(first.prompt.id, second.prompt.id);
  assert.equal(first.promptColor.id, second.promptColor.id);
  assert.deepEqual(
    first.buttons.map((color) => color.id),
    second.buttons.map((color) => color.id),
  );
  assert.equal(first.answerIndex, second.answerIndex);
});

test('调色板里的 7 种颜色都会被抽到', () => {
  const seen = new Set<string>();
  const random = seeded(7);
  for (let index = 0; index < 500; index += 1) {
    const challenge = getLevelChallenge((index % 40) + 1, random);
    seen.add(challenge.prompt.id);
    for (const color of challenge.buttons) seen.add(color.id);
  }
  assert.equal(seen.size, COLOR_PALETTE.length);
});

test('颜色集合签名与顺序无关', () => {
  assert.equal(buttonSetSignature(['red', 'blue', 'black']), buttonSetSignature(['black', 'red', 'blue']));
  assert.notEqual(buttonSetSignature(['red', 'blue']), buttonSetSignature(['red', 'green']));
});

test('同一描述文字不会连续出现三次，任意十题内不超过三次', () => {
  const random = seeded(4242);
  let memory: ChallengeMemory | undefined;
  const history: string[] = [];
  for (let index = 0; index < 1000; index += 1) {
    const challenge = getLevelChallenge(index + 1, random, memory);
    history.push(challenge.prompt.id);

    const lastThree = history.slice(-3);
    assert.ok(
      !(lastThree.length === 3 && lastThree.every((id) => id === challenge.prompt.id)),
      `第 ${index + 1} 题出现连续三次相同文字`,
    );

    const countInTen = history
      .slice(-10)
      .filter((id) => id === challenge.prompt.id).length;
    assert.ok(
      countInTen <= 3,
      `第 ${index + 1} 题前，同一文字在十题内出现了 ${countInTen} 次`,
    );

    memory = challengeMemory(challenge, memory);
  }
});

test('关卡没有上限，每关仍限时 2 秒', () => {
  assert.equal(REACTION_MS, 2000);
  const high = getLevelChallenge(137, seeded(31));
  assert.equal(high.level, 137);
  assert.ok(high.buttons.length >= 2 && high.buttons.length <= 6);
  assert.equal(high.buttons[high.answerIndex].id, high.prompt.id);
});
