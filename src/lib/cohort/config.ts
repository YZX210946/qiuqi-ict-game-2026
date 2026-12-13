/** 匿名群体分析的参与偏好。默认关闭，必须由玩家主动开启。 */

import { readJson, writeJson } from '../storage';

export interface CohortSettings {
  enabled: boolean;
  /** 玩家确认参与的时间。 */
  consentAt: number | null;
  lastSyncedAt: number | null;
}

const SETTINGS_KEY = 'qiuqi.settings.cohort.v1';

export const DEFAULT_COHORT_SETTINGS: CohortSettings = {
  enabled: false,
  consentAt: null,
  lastSyncedAt: null,
};

function timestamp(value: unknown): number | null {
  const number = Number(value);
  return Number.isFinite(number) && number > 0 ? number : null;
}

export function normalizeCohortSettings(value: unknown): CohortSettings {
  const raw = (value ?? {}) as Partial<CohortSettings>;
  return {
    enabled: raw.enabled === true,
    consentAt: timestamp(raw.consentAt),
    lastSyncedAt: timestamp(raw.lastSyncedAt),
  };
}

export async function loadCohortSettings(): Promise<CohortSettings> {
  const raw = await readJson<unknown>(SETTINGS_KEY, null);
  if (!raw) return { ...DEFAULT_COHORT_SETTINGS };
  return normalizeCohortSettings(raw);
}

export async function saveCohortSettings(settings: CohortSettings): Promise<void> {
  await writeJson(SETTINGS_KEY, normalizeCohortSettings(settings));
}

export async function enableCohortSharing(): Promise<CohortSettings> {
  const current = await loadCohortSettings();
  const next: CohortSettings = {
    ...current,
    enabled: true,
    consentAt: current.consentAt ?? Date.now(),
  };
  await saveCohortSettings(next);
  return next;
}

export async function disableCohortSharing(): Promise<CohortSettings> {
  const current = await loadCohortSettings();
  const next: CohortSettings = { ...current, enabled: false };
  await saveCohortSettings(next);
  return next;
}

export async function markCohortSynced(at: number = Date.now()): Promise<CohortSettings> {
  const current = await loadCohortSettings();
  const next: CohortSettings = { ...current, lastSyncedAt: at };
  await saveCohortSettings(next);
  return next;
}
