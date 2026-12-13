import { readJson, writeJson } from '../../lib/storage';
import type { SchulteShape } from './layouts';

const recordKey = (shape: SchulteShape, count: number) =>
  `qiuqi.record.schulte.${shape}.${count}.v1`;

/** 读取某个轮廓/数量组合的最快完成时间（毫秒）。 */
export async function loadSchulteBest(
  shape: SchulteShape,
  count: number,
): Promise<number | null> {
  const value = await readJson<unknown>(recordKey(shape, count), null);
  if (typeof value === 'number' && Number.isFinite(value) && value > 0) {
    return value;
  }
  return null;
}

export async function saveSchulteBest(
  shape: SchulteShape,
  count: number,
  bestTimeMs: number,
): Promise<void> {
  await writeJson(recordKey(shape, count), Math.max(1, Math.round(bestTimeMs)));
}
