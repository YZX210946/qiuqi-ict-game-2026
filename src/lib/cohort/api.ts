/** 后端 API 客户端：同步匿名快照与逐局记录，读取群体概览。 */

import { Platform } from 'react-native';

import type { RoundRecord } from '../rounds';
import type { CohortOverview, CohortSnapshot } from './types';

const ENV_API_BASE = (
  typeof process !== 'undefined' ? process.env.EXPO_PUBLIC_API_BASE_URL : undefined
)?.trim();
const API_BASE = (ENV_API_BASE || '/api').replace(/\/+$/, '');

export class CohortError extends Error {
  readonly code: 'unavailable' | 'network' | 'server';

  constructor(message: string, code: CohortError['code'] = 'unavailable') {
    super(message);
    this.name = 'CohortError';
    this.code = code;
  }
}

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  if (API_BASE.startsWith('/') && Platform.OS !== 'web') {
    throw new CohortError('App 内需要配置 EXPO_PUBLIC_API_BASE_URL 才能使用群体分析。');
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 20_000);
  try {
    const response = await fetch(`${API_BASE}${path}`, {
      ...init,
      headers: {
        ...(init.body ? { 'Content-Type': 'application/json' } : {}),
        ...(init.headers ?? {}),
      },
      signal: controller.signal,
    });
    const text = await response.text();

    if (!response.ok) {
      let message = `数据服务返回 ${response.status}`;
      try {
        const parsed = JSON.parse(text) as { error?: { message?: unknown } };
        if (typeof parsed.error?.message === 'string') message = parsed.error.message;
      } catch {
        // 保留状态码文案。
      }
      throw new CohortError(
        message,
        response.status === 404 ? 'unavailable' : 'server',
      );
    }

    if (!text) return {} as T;
    return JSON.parse(text) as T;
  } catch (error) {
    if (error instanceof CohortError) throw error;
    if ((error as { name?: string })?.name === 'AbortError') {
      throw new CohortError('数据服务响应超时，请稍后再试。', 'network');
    }
    throw new CohortError(
      '连接数据服务失败，请检查网络或后端是否已经部署。',
      'network',
    );
  } finally {
    clearTimeout(timer);
  }
}

function roundPayload(round: RoundRecord) {
  return {
    gameId: round.gameId,
    at: round.at,
    durationMs: round.durationMs,
    outcome: round.outcome,
    ...(round.score !== undefined ? { score: round.score } : {}),
    ...(round.errors !== undefined ? { errors: round.errors } : {}),
    ...(round.maxCombo !== undefined ? { maxCombo: round.maxCombo } : {}),
    ...(round.spec ? { spec: round.spec } : {}),
    ...(round.mode ? { mode: round.mode } : {}),
  };
}

export async function syncPlayer(
  playerId: string,
  snapshot: CohortSnapshot,
  rounds: readonly RoundRecord[],
): Promise<void> {
  await request(`/players/${encodeURIComponent(playerId)}/sync`, {
    method: 'POST',
    body: JSON.stringify({
      snapshot,
      rounds: rounds.map(roundPayload),
    }),
  });
}

export async function fetchCohortOverview(playerId: string): Promise<CohortOverview> {
  const overview = await request<CohortOverview>(
    `/cohort?playerId=${encodeURIComponent(playerId)}`,
  );
  if (
    !overview ||
    typeof overview.players !== 'number' ||
    !Array.isArray(overview.games) ||
    !Array.isArray(overview.comparisons)
  ) {
    throw new CohortError('数据服务返回的群体数据格式不正确。', 'server');
  }
  return overview;
}

export async function deletePlayer(playerId: string): Promise<void> {
  await request(`/players/${encodeURIComponent(playerId)}`, { method: 'DELETE' });
}
