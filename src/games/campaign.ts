export const CAMPAIGN_MIN_GAMES = 3;

/** 从候选游戏里随机挑下一个，且不会和上一关相同。 */
export function pickCampaignGame(
  gameIds: readonly string[],
  previous: string | null,
  random: () => number = Math.random,
): string {
  if (gameIds.length === 0) throw new Error('campaign requires at least one game');
  const candidates = gameIds.filter((id) => id !== previous);
  const pool = candidates.length > 0 ? candidates : gameIds;
  return pool[Math.floor(random() * pool.length)];
}

/**
 * 生成一段随机关卡表，保证相邻两题不会来自同一个游戏。
 * 连续玩法时也可以指定上一关，避免跨批次重复。
 */
export function createCampaignSchedule(
  gameIds: readonly string[],
  count: number,
  random: () => number = Math.random,
  previous: string | null = null,
): string[] {
  const schedule: string[] = [];
  let last = previous;
  for (let index = 0; index < count; index += 1) {
    const next = pickCampaignGame(gameIds, last, random);
    schedule.push(next);
    last = next;
  }
  return schedule;
}
