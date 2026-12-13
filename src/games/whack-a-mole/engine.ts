/**
 * 打地鼠的难度曲线与选洞逻辑，纯函数，便于测试。
 */

export const HOLE_COUNT = 9;
export const ROUND_MS = 30_000;

function progress(elapsedMs: number): number {
  return Math.max(0, Math.min(1, elapsedMs / ROUND_MS));
}

/** 地鼠停留时间：普通约 600→420ms，慢地鼠约 1050→800ms。 */
export function moleDuration(elapsedMs: number, slow = false): number {
  const t = progress(elapsedMs);
  return slow ? Math.round(1050 - 250 * t) : Math.round(600 - 180 * t);
}

/** 每局固定混入一些慢地鼠：第一只以及之后每 4 只中的一只。 */
export function isSlowSpawn(spawnIndex: number): boolean {
  return spawnIndex === 0 || spawnIndex % 4 === 0;
}

/** 下一只地鼠的间隔：开局约 320–440ms，后段约 180–300ms。 */
export function spawnDelay(elapsedMs: number, random: () => number = Math.random): number {
  const base = 380 - 140 * progress(elapsedMs);
  return Math.max(170, Math.round(base + (random() - 0.5) * 120));
}

/** 从空闲洞里随机选一个；空地鼠同时最多 2 只。 */
export function pickHole(
  active: readonly number[],
  random: () => number = Math.random,
): number | null {
  const available = Array.from({ length: HOLE_COUNT }, (_, index) => index).filter(
    (index) => !active.includes(index),
  );
  if (available.length === 0) return null;
  return available[Math.floor(random() * available.length)];
}
