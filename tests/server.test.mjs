import assert from 'node:assert/strict';
import test from 'node:test';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { startServer } from '../server/index.mjs';
import { createStore } from '../server/store.mjs';

const now = Date.now();

function snapshot(bestTimeMs, passed, failed) {
  return {
    v: 1,
    updatedAt: now,
    totalPlays: passed + failed,
    totalMs: bestTimeMs * (passed + failed),
    activeDays: 1,
    overallPassRate: passed / (passed + failed),
    bestStreak: passed,
    games: [
      {
        gameId: 'schulte',
        plays: passed + failed,
        passed,
        failed,
        abandoned: 0,
        ended: 0,
        bestTimeMs,
        avgPassedMs: bestTimeMs + 2000,
        avgErrors: failed,
        bestScore: null,
      },
    ],
    recent: [],
  };
}

function rounds(bestTimeMs, passed, failed) {
  const list = [];
  for (let index = 0; index < passed + failed; index += 1) {
    list.push({
      gameId: 'schulte',
      at: now - (index + 1) * 60_000,
      durationMs: bestTimeMs + index * 1000,
      outcome: index < passed ? 'passed' : 'failed',
      score: bestTimeMs + index * 1000,
      errors: index < passed ? 0 : 1,
      spec: '25 数字 · 方格',
      mode: 'solo',
    });
  }
  return list;
}

async function withServer(callback) {
  const directory = await mkdtemp(join(tmpdir(), 'qiuqi-server-'));
  const store = await createStore({ dataFile: join(directory, 'store.json') });
  const started = await startServer({ port: 0, store });
  try {
    await callback(`http://127.0.0.1:${started.port}/api`);
  } finally {
    await new Promise((resolve) => started.server.close(resolve));
    await store.close();
    await rm(directory, { recursive: true, force: true });
  }
}

test('后端保存逐局记录并返回群体百分位', async () => {
  await withServer(async (base) => {
    const players = [
      { id: 'test-player-a', best: 30_000, passed: 4, failed: 1 },
      { id: 'test-player-b', best: 45_000, passed: 2, failed: 2 },
      { id: 'test-player-c', best: 60_000, passed: 3, failed: 0 },
      { id: 'test-player-d', best: 25_000, passed: 1, failed: 2 },
    ];

    for (const player of players) {
      const response = await fetch(`${base}/players/${player.id}/sync`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          snapshot: snapshot(player.best, player.passed, player.failed),
          rounds: rounds(player.best, player.passed, player.failed),
        }),
      });
      assert.equal(response.status, 200);
    }

    const response = await fetch(`${base}/cohort?playerId=test-player-a`);
    assert.equal(response.status, 200);
    const overview = await response.json();
    assert.equal(overview.players, 4);
    assert.equal(overview.rounds, 15);
    assert.equal(overview.games[0].title, '舒尔特');
    assert.equal(overview.comparisons.length, 1);
    assert.equal(overview.comparisons[0].percentile, 67);
    assert.equal(overview.comparisons[0].sample, 3);
  });
});

test('非法 playerId 被拒绝，删除后不再计入群体', async () => {
  await withServer(async (base) => {
    const invalid = await fetch(`${base}/players/bad/sync`, { method: 'POST' });
    assert.equal(invalid.status, 404);

    const shortId = await fetch(`${base}/players/abc/sync`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ snapshot: snapshot(30_000, 1, 0), rounds: [] }),
    });
    assert.equal(shortId.status, 404);

    await fetch(`${base}/players/test-player-x/sync`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ snapshot: snapshot(30_000, 1, 0), rounds: [] }),
    });
    let overview = await (await fetch(`${base}/cohort`)).json();
    assert.equal(overview.players, 1);

    const deleted = await fetch(`${base}/players/test-player-x`, { method: 'DELETE' });
    assert.equal(deleted.status, 200);
    overview = await (await fetch(`${base}/cohort`)).json();
    assert.equal(overview.players, 0);
  });
});
