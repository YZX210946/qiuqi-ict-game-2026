/** 本地最佳记录的数据结构与纯逻辑（不依赖存储实现，便于单元测试）。 */

export interface ColorRecord {
  /** 一轮中连续答对的最好题数。 */
  bestCount: number;
}

export interface PuzzleRecord {
  /** 最快完成时间，毫秒。 */
  bestTimeMs: number;
  /** 最快完成时的步数。 */
  bestMoves: number;
  /** 该图案累计完成的次数。 */
  plays: number;
}

export const DEFAULT_COLOR_RECORD: ColorRecord = { bestCount: 0 };

export function mergeColorRecord(previous: ColorRecord, count: number): ColorRecord {
  return count > previous.bestCount ? { bestCount: count } : previous;
}

export function isBetterPuzzleTime(previous: PuzzleRecord | null, timeMs: number): boolean {
  return !previous || timeMs < previous.bestTimeMs;
}

export function mergePuzzleRecord(
  previous: PuzzleRecord | null,
  timeMs: number,
  moves: number,
): PuzzleRecord {
  const plays = (previous?.plays ?? 0) + 1;
  if (!previous || timeMs < previous.bestTimeMs) {
    return { bestTimeMs: timeMs, bestMoves: moves, plays };
  }
  return { ...previous, plays };
}

/** 校验从本地读出的数据，旧版本或损坏数据不应把界面弄坏。 */
export function normalizeColorRecord(value: unknown): ColorRecord {
  const raw = value as
    | (Partial<ColorRecord> & { bestLevel?: unknown })
    | null
    | undefined;
  // 兼容旧版「最高关卡」记录，把它当作最佳题数继续使用。
  const count = Math.floor(Number(raw?.bestCount ?? raw?.bestLevel));
  return { bestCount: Number.isFinite(count) ? Math.max(0, count) : 0 };
}

export function normalizePuzzleRecord(value: unknown): PuzzleRecord | null {
  const raw = value as Partial<PuzzleRecord> | null | undefined;
  const bestTimeMs = Number(raw?.bestTimeMs);
  if (!Number.isFinite(bestTimeMs) || bestTimeMs < 0) return null;
  const bestMoves = Math.floor(Number(raw?.bestMoves));
  const plays = Math.floor(Number(raw?.plays));
  return {
    bestTimeMs,
    bestMoves: Number.isFinite(bestMoves) ? Math.max(1, bestMoves) : 1,
    plays: Number.isFinite(plays) ? Math.max(1, plays) : 1,
  };
}
