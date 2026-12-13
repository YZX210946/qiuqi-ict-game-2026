import { readJson, writeJson } from '../../lib/storage';

const recordKey = (size: number) => `qiuqi.record.sudoku.${size}.v1`;

export async function loadSudokuBest(size: number): Promise<number | null> {
  const value = await readJson<unknown>(recordKey(size), null);
  if (typeof value === 'number' && Number.isFinite(value) && value > 0) return value;
  return null;
}

export async function saveSudokuBest(size: number, bestTimeMs: number): Promise<void> {
  await writeJson(recordKey(size), Math.max(1, Math.round(bestTimeMs)));
}
