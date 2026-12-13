import { readJson, writeJson } from '../../lib/storage';

const BEST_KEY = 'qiuqi.record.whack-a-mole.v1';

export async function loadMoleBest(): Promise<number | null> {
  const value = await readJson<unknown>(BEST_KEY, null);
  if (typeof value === 'number' && Number.isFinite(value) && value >= 0) {
    return Math.floor(value);
  }
  return null;
}

export async function saveMoleBest(score: number): Promise<void> {
  await writeJson(BEST_KEY, Math.max(0, Math.floor(score)));
}
