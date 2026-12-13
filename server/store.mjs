/**
 * 服务端存储：有 DATABASE_URL 时用 Postgres（Render），否则用本地 JSON 文件。
 * 每个玩家一条快照 + 原始逐局记录（按 playerId + roundKey 去重）。
 */
import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import { dirname } from 'node:path';

const OUTCOMES = new Set(['passed', 'failed', 'abandoned', 'ended']);
const MAX_DURATION_MS = 6 * 60 * 60 * 1000;
const MAX_ROUNDS_PER_SYNC = 400;

export function normalizePlayerId(value) {
  if (typeof value !== 'string') return null;
  const id = value.trim();
  return /^[A-Za-z0-9_-]{8,64}$/.test(id) ? id : null;
}

function finite(value) {
  const number = Number(value);
  return Number.isFinite(number) ? number : undefined;
}

export function normalizeRounds(input) {
  if (!Array.isArray(input)) return [];
  const rounds = [];
  const seen = new Set();
  for (const item of input) {
    if (!item || typeof item !== 'object') continue;
    const gameId = typeof item.gameId === 'string' ? item.gameId.trim() : '';
    if (!gameId || !/^[a-z0-9-]{2,32}$/.test(gameId)) continue;
    const at = finite(item.at);
    if (at === undefined || at <= 0) continue;
    const roundKey = `${gameId}:${Math.round(at)}`;
    if (seen.has(roundKey)) continue;
    seen.add(roundKey);

    const duration = finite(item.durationMs);
    const score = finite(item.score);
    const errors = finite(item.errors);
    const maxCombo = finite(item.maxCombo);
    rounds.push({
      roundKey,
      gameId,
      at: Math.round(at),
      durationMs: Math.min(
        MAX_DURATION_MS,
        Math.max(0, duration === undefined ? 0 : duration),
      ),
      outcome: OUTCOMES.has(item.outcome) ? item.outcome : 'ended',
      score: score === undefined ? null : score,
      errors: errors === undefined ? null : Math.max(0, Math.round(errors)),
      maxCombo: maxCombo === undefined ? null : Math.max(0, Math.round(maxCombo)),
      spec: typeof item.spec === 'string' ? item.spec.trim().slice(0, 40) : null,
      mode: item.mode === 'campaign' ? 'campaign' : item.mode === 'solo' ? 'solo' : null,
    });
    if (rounds.length >= MAX_ROUNDS_PER_SYNC) break;
  }
  return rounds;
}

function emptyFileData() {
  return { players: {}, rounds: [] };
}

function createFileStore(file) {
  let data = emptyFileData();
  let loaded = false;
  let queue = Promise.resolve();

  const load = async () => {
    if (loaded) return;
    try {
      const raw = await readFile(file, 'utf8');
      const parsed = JSON.parse(raw);
      data = {
        players: parsed && typeof parsed.players === 'object' ? parsed.players : {},
        rounds: Array.isArray(parsed?.rounds) ? parsed.rounds : [],
      };
    } catch {
      data = emptyFileData();
    }
    loaded = true;
  };

  const persist = async () => {
    await mkdir(dirname(file), { recursive: true });
    const temporary = `${file}.tmp`;
    await writeFile(temporary, JSON.stringify(data));
    await rename(temporary, file);
  };

  return {
    async init() {
      await load();
    },
    upsertPlayer(playerId, snapshot, rounds) {
      queue = queue.then(async () => {
        await load();
        data.players[playerId] = snapshot;
        const existing = new Set(
          data.rounds
            .filter((round) => round.playerId === playerId)
            .map((round) => round.roundKey),
        );
        for (const round of rounds) {
          if (existing.has(round.roundKey)) continue;
          existing.add(round.roundKey);
          data.rounds.push({ playerId, ...round });
        }
        // 本地演示时防止文件无限增长。
        if (data.rounds.length > 100_000) {
          data.rounds = data.rounds.slice(-100_000);
        }
        await persist();
      });
      return queue;
    },
    async listSnapshots(limit = 2000) {
      await queue;
      await load();
      return Object.entries(data.players)
        .slice(-limit)
        .map(([playerId, snapshot]) => ({ playerId, snapshot }));
    },
    async deletePlayer(playerId) {
      queue = queue.then(async () => {
        await load();
        delete data.players[playerId];
        data.rounds = data.rounds.filter((round) => round.playerId !== playerId);
        await persist();
      });
      return queue;
    },
    async dumpForStats() {
      await queue;
      await load();
      return {
        players: Object.entries(data.players).map(([playerId, snapshot]) => ({
          playerId,
          snapshot,
        })),
        rounds: data.rounds.map((round) => ({ ...round })),
      };
    },
    async close() {
      await queue;
    },
  };
}

async function createPostgresStore(connectionString, poolFactory) {
  const Pool = poolFactory ?? (await import('pg')).Pool;
  const pool = new Pool({
    connectionString,
    ssl: /sslmode=require/i.test(connectionString)
      ? { rejectUnauthorized: false }
      : undefined,
  });

  const query = (text, params) => pool.query(text, params);

  return {
    async init() {
      await query(`
        CREATE TABLE IF NOT EXISTS players (
          player_id TEXT PRIMARY KEY,
          snapshot JSONB NOT NULL,
          updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
        )
      `);
      await query(`
        CREATE TABLE IF NOT EXISTS rounds (
          player_id TEXT NOT NULL,
          round_key TEXT NOT NULL,
          game_id TEXT NOT NULL,
          at BIGINT NOT NULL,
          duration_ms INTEGER NOT NULL,
          outcome TEXT NOT NULL,
          score DOUBLE PRECISION,
          errors INTEGER,
          max_combo INTEGER,
          spec TEXT,
          mode TEXT,
          created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
          PRIMARY KEY (player_id, round_key)
        )
      `);
      await query(`
        CREATE INDEX IF NOT EXISTS rounds_game_at_idx ON rounds (game_id, at)
      `);
    },

    async upsertPlayer(playerId, snapshot, rounds) {
      const client = await pool.connect();
      try {
        await client.query('BEGIN');
        await client.query(
          `INSERT INTO players (player_id, snapshot, updated_at)
           VALUES ($1, $2, now())
           ON CONFLICT (player_id)
           DO UPDATE SET snapshot = EXCLUDED.snapshot, updated_at = now()`,
          [playerId, snapshot],
        );

        if (rounds.length > 0) {
          const params = [];
          const rows = rounds.map((round, index) => {
            const base = index * 11;
            params.push(
              playerId,
              round.roundKey,
              round.gameId,
              round.at,
              round.durationMs,
              round.outcome,
              round.score,
              round.errors,
              round.maxCombo,
              round.spec,
              round.mode,
            );
            return `($${base + 1},$${base + 2},$${base + 3},$${base + 4},$${base + 5},$${base + 6},$${base + 7},$${base + 8},$${base + 9},$${base + 10},$${base + 11})`;
          });
          await client.query(
            `INSERT INTO rounds
              (player_id, round_key, game_id, at, duration_ms, outcome, score, errors, max_combo, spec, mode)
             VALUES ${rows.join(',')}
             ON CONFLICT DO NOTHING`,
            params,
          );
        }

        await client.query('COMMIT');
      } catch (error) {
        await client.query('ROLLBACK');
        throw error;
      } finally {
        client.release();
      }
    },

    async listSnapshots(limit = 2000) {
      const result = await query(
        'SELECT player_id, snapshot FROM players ORDER BY updated_at DESC LIMIT $1',
        [limit],
      );
      return result.rows.map((row) => ({
        playerId: row.player_id,
        snapshot: row.snapshot,
      }));
    },

    async deletePlayer(playerId) {
      await query('DELETE FROM rounds WHERE player_id = $1', [playerId]);
      await query('DELETE FROM players WHERE player_id = $1', [playerId]);
    },

    async dumpForStats() {
      const [players, rounds] = await Promise.all([
        query('SELECT player_id, snapshot FROM players'),
        query(
          'SELECT player_id, game_id, at, duration_ms, outcome, spec, score, errors, max_combo FROM rounds ORDER BY at',
        ),
      ]);
      return {
        players: players.rows.map((row) => ({
          playerId: row.player_id,
          snapshot: row.snapshot,
        })),
        rounds: rounds.rows.map((row) => ({
          playerId: row.player_id,
          gameId: row.game_id,
          at: Number(row.at),
          durationMs: Number(row.duration_ms),
          outcome: row.outcome,
          spec: row.spec,
          score: row.score,
          errors: row.errors,
          maxCombo: row.max_combo,
        })),
      };
    },

    async close() {
      await pool.end();
    },
  };
}

export async function createStore(options = {}) {
  const databaseUrl = options.databaseUrl ?? process.env.DATABASE_URL?.trim();
  if (databaseUrl) {
    return createPostgresStore(databaseUrl, options.poolFactory);
  }
  return createFileStore(
    options.dataFile ?? process.env.DATA_FILE ?? 'server/.data/store.json',
  );
}
