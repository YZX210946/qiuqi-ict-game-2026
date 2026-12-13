/** 本地/线上后端 API 冒烟：写入 3 位玩家，读取群体对比。 */
const BASE = (process.env.API_BASE ?? 'http://127.0.0.1:8096/api').replace(/\/+$/, '');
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

const players = [
  { id: 'probe-player-a', best: 30_000, passed: 4, failed: 1 },
  { id: 'probe-player-b', best: 45_000, passed: 2, failed: 2 },
  { id: 'probe-player-c', best: 60_000, passed: 3, failed: 0 },
  { id: 'probe-player-d', best: 25_000, passed: 1, failed: 2 },
];

for (const player of players) {
  const response = await fetch(`${BASE}/players/${player.id}/sync`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      snapshot: snapshot(player.best, player.passed, player.failed),
      rounds: rounds(player.best, player.passed, player.failed),
    }),
  });
  console.log('sync', player.id, response.status, (await response.text()).slice(0, 120));
}

const overviewResponse = await fetch(`${BASE}/cohort?playerId=probe-player-a`);
console.log('cohort', overviewResponse.status);
console.log(JSON.stringify(await overviewResponse.json(), null, 2));

if (process.env.API_KEEP !== '1') {
  for (const player of players) {
    const response = await fetch(`${BASE}/players/${player.id}`, { method: 'DELETE' });
    console.log('delete', player.id, response.status);
  }
}

