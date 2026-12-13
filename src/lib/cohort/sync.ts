/** 群体数据的同步编排：本地记录 → 匿名快照 + 逐局记录 → 后端 API。 */

import {
  gameCategory,
  gameMetricKind,
  gameMetricLabel,
  gameTitle,
} from '../../games/catalog';
import { buildPlayerProfile } from '../analysis/metrics';
import { loadRounds } from '../telemetry';
import {
  CohortError,
  deletePlayer,
  fetchCohortOverview as fetchOverview,
  syncPlayer,
} from './api';
import { loadCohortSettings, markCohortSynced } from './config';
import { getPlayerId } from './playerId';
import { buildCohortSnapshot } from './snapshot';
import type { CohortOverview } from './types';

const NAMING = {
  titleOf: gameTitle,
  categoryOf: gameCategory,
  metricKindOf: gameMetricKind,
  metricLabelOf: gameMetricLabel,
};

export type SyncResult =
  | { status: 'ok'; at: number }
  | { status: 'disabled' | 'empty' }
  | { status: 'unavailable'; message: string };

let pendingTimer: ReturnType<typeof setTimeout> | null = null;

export async function syncCohortNow(): Promise<SyncResult> {
  const settings = await loadCohortSettings();
  if (!settings.enabled) return { status: 'disabled' };

  const rounds = await loadRounds();
  if (rounds.length === 0) return { status: 'empty' };

  const profile = buildPlayerProfile(rounds, NAMING);
  const snapshot = buildCohortSnapshot(profile, rounds, Date.now());

  try {
    await syncPlayer(await getPlayerId(), snapshot, rounds);
  } catch (error) {
    const message =
      error instanceof CohortError
        ? error.message
        : '同步匿名数据失败，请稍后再试。';
    return { status: 'unavailable', message };
  }

  const at = Date.now();
  await markCohortSynced(at);
  return { status: 'ok', at };
}

/** 每局结束后延迟同步，避免连续开局时频繁写库。 */
export function scheduleCohortSync(delayMs = 6000): void {
  if (pendingTimer) clearTimeout(pendingTimer);
  pendingTimer = setTimeout(() => {
    pendingTimer = null;
    void syncCohortNow();
  }, delayMs);
}

export async function fetchCohortOverview(): Promise<CohortOverview> {
  return fetchOverview(await getPlayerId());
}

export async function deleteMySharedData(): Promise<boolean> {
  try {
    await deletePlayer(await getPlayerId());
    return true;
  } catch {
    // 离线时也允许玩家关闭共享；服务端删除失败由界面提示。
    return false;
  }
}
