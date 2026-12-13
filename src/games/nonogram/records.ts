import { readJson, writeJson } from '../../lib/storage';

const recordKey = (width: number, height: number) =>
  `qiuqi.record.nonogram.${width}x${height}.v1`;

export async function loadNonogramBest(
  width: number,
  height: number,
): Promise<number | null> {
  const value = await readJson<unknown>(recordKey(width, height), null);
  if (typeof value === 'number' && Number.isFinite(value) && value > 0) return value;
  return null;
}

export async function saveNonogramBest(
  width: number,
  height: number,
  bestTimeMs: number,
): Promise<void> {
  await writeJson(recordKey(width, height), Math.max(1, Math.round(bestTimeMs)));
}
