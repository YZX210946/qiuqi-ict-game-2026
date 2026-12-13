import assert from 'node:assert/strict';
import test from 'node:test';

import {
  CAMPAIGN_MIN_GAMES,
  createCampaignSchedule,
  pickCampaignGame,
} from '../src/games/campaign.ts';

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

const GAME_IDS = ['color-match', 'sliding-puzzle', 'schulte', 'sudoku', 'nonogram', 'whack-a-mole', 'attention-ball', 'key-path', 'value-path'];

test('随机关卡可以无限生成，且相邻两题不来自同一个游戏', () => {
  for (let seed = 1; seed <= 300; seed += 1) {
    const schedule = createCampaignSchedule(GAME_IDS, 100, seeded(seed * 97));
    assert.equal(schedule.length, 100);
    for (const id of schedule) assert.ok(GAME_IDS.includes(id));
    for (let index = 1; index < schedule.length; index += 1) {
      assert.notEqual(schedule[index], schedule[index - 1]);
    }
  }

  const previous = pickCampaignGame(GAME_IDS, null, seeded(42));
  const next = pickCampaignGame(GAME_IDS, previous, seeded(43));
  assert.notEqual(next, previous);
});

test('随机关卡覆盖多种游戏，且没有游戏时直接报错', () => {
  const schedule = createCampaignSchedule(GAME_IDS, 60, seeded(20261209));
  assert.equal(new Set(schedule).size, GAME_IDS.length);
  assert.equal(CAMPAIGN_MIN_GAMES, 3);

  const subset = GAME_IDS.slice(0, CAMPAIGN_MIN_GAMES);
  const subsetSchedule = createCampaignSchedule(subset, 10, seeded(77));
  assert.ok(subsetSchedule.every((id) => subset.includes(id)));
  for (let index = 1; index < subsetSchedule.length; index += 1) {
    assert.notEqual(subsetSchedule[index], subsetSchedule[index - 1]);
  }
  assert.throws(() => createCampaignSchedule([], 10), /at least one game/);
});
