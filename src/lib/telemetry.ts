/**
 * 逐局埋点的本地存储与事件广播。
 *
 * - 只写入本机 AsyncStorage，不联网、不上传；
 * - 写入串行化，避免连续两局结束时互相覆盖；
 * - 写入的同时广播事件，界面可以立刻弹出即时点评。
 */

import {
  appendRound,
  normalizeRoundList,
  normalizeRoundRecord,
  type RoundOutcome,
  type RoundRecord,
} from './rounds';
import { readJson, writeJson } from './storage';

const ROUNDS_KEY = 'qiuqi.telemetry.rounds.v1';

export interface RoundInput {
  gameId: string;
  durationMs: number;
  outcome: RoundOutcome;
  at?: number;
  score?: number;
  correct?: number;
  errors?: number;
  maxCombo?: number;
  spec?: string;
  mode?: 'solo' | 'campaign';
}

type RoundListener = (record: RoundRecord) => void;

const listeners = new Set<RoundListener>();
const startedAt = new Map<string, number>();
/** 同一玩法短时间内的重复上报（例如连点结算按钮）只保留一次。 */
const lastRecordAt = new Map<string, number>();
let writeQueue: Promise<void> = Promise.resolve();

/** 订阅「一局结束」，返回取消订阅函数。 */
export function subscribeRounds(listener: RoundListener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function emitRound(record: RoundRecord): void {
  for (const listener of [...listeners]) {
    try {
      listener(record);
    } catch {
      // 单个订阅者出错不应影响埋点写入。
    }
  }
}

export async function loadRounds(): Promise<RoundRecord[]> {
  const raw = await readJson<unknown>(ROUNDS_KEY, []);
  return normalizeRoundList(raw);
}

/** 记录开始时间，供没有自带计时的玩法兜底计算用时。 */
export function markRoundStart(gameId: string, at: number = Date.now()): void {
  startedAt.set(gameId, at);
}

export function elapsedSinceStart(gameId: string, now: number = Date.now()): number | undefined {
  const start = startedAt.get(gameId);
  if (start === undefined) return undefined;
  return Math.max(0, now - start);
}

export function clearRoundStart(gameId: string): void {
  startedAt.delete(gameId);
}

export function recordRound(input: RoundInput): Promise<RoundRecord | null> {
  const now = input.at ?? Date.now();
  const previousAt = lastRecordAt.get(input.gameId);
  if (previousAt !== undefined && Math.abs(now - previousAt) < 600) {
    return Promise.resolve(null);
  }
  lastRecordAt.set(input.gameId, now);

  const record = normalizeRoundRecord({
    ...input,
    at: now,
  });
  if (!record) return Promise.resolve(null);

  // 先广播，点评卡片不用等本地写入完成。
  emitRound(record);

  writeQueue = writeQueue.then(
    async () => {
      const rounds = await loadRounds();
      await writeJson(ROUNDS_KEY, appendRound(rounds, record));
    },
    async () => {
      const rounds = await loadRounds();
      await writeJson(ROUNDS_KEY, appendRound(rounds, record));
    },
  );

  return writeQueue.then(() => record);
}

export async function clearRounds(): Promise<void> {
  writeQueue = writeQueue.then(
    async () => {
      await writeJson(ROUNDS_KEY, []);
    },
    async () => {
      await writeJson(ROUNDS_KEY, []);
    },
  );
  await writeQueue;
}
