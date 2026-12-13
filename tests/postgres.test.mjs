import assert from 'node:assert/strict';
import test from 'node:test';
import { newDb } from 'pg-mem';

import { createStore } from '../server/store.mjs';

const now = Date.now();

function snapshot(bestTimeMs) {
  return {
    v: 1,
    updatedAt: now,
    totalPlays: 2,
    totalMs: bestTimeMs * 2,
    activeDays: 1,
    overallPassRate: 1,
    bestStreak: 2,
    games: [
      {
        gameId: 'schulte',
        plays: 2,
        passed: 2,
        failed: 0,
        abandoned: 0,
        ended: 0,
        bestTimeMs,
        avgPassedMs: bestTimeMs,
        avgErrors: 0,
        bestScore: null,
      },
    ],
    recent: [],
  };
}

test('Postgres 存储支持建表、写入、读取与删除', async () => {
  const database = newDb();
  const { Pool } = database.adapters.createPg();
  const store = await createStore({
    databaseUrl: 'postgres://memory',
    poolFactory: Pool,
  });
  await store.init();

  await store.upsertPlayer('pg-player-a', snapshot(30_000), [
    {
      roundKey: 'schulte:1',
      gameId: 'schulte',
      at: now,
      durationMs: 30_000,
      outcome: 'passed',
      score: 30_000,
      errors: 0,
      maxCombo: null,
      spec: '25 数字 · 方格',
      mode: 'solo',
    },
  ]);
  await store.upsertPlayer('pg-player-b', snapshot(40_000), []);

  let players = await store.listSnapshots();
  assert.equal(players.length, 2);
  const a = players.find((player) => player.playerId === 'pg-player-a');
  assert.equal(a.snapshot.games[0].bestTimeMs, 30_000);

  await store.deletePlayer('pg-player-a');
  players = await store.listSnapshots();
  assert.deepEqual(
    players.map((player) => player.playerId),
    ['pg-player-b'],
  );

  await store.close();
});
