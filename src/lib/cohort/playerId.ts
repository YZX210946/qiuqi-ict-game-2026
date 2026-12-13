/** 每台设备一个随机玩家 ID，用于服务端区分匿名快照；不含任何身份信息。 */

import { readJson, writeJson } from '../storage';

const PLAYER_ID_KEY = 'qiuqi.player.id.v1';
const VALID = /^[A-Za-z0-9_-]{8,64}$/;

function generatePlayerId(): string {
  const cryptoObject =
    typeof globalThis !== 'undefined'
      ? (globalThis as unknown as { crypto?: Crypto }).crypto
      : undefined;
  if (cryptoObject && typeof cryptoObject.randomUUID === 'function') {
    return cryptoObject.randomUUID();
  }
  const random = Math.random().toString(36).slice(2);
  return `p_${Date.now().toString(36)}_${random}`;
}

export async function getPlayerId(): Promise<string> {
  const stored = await readJson<unknown>(PLAYER_ID_KEY, null);
  if (typeof stored === 'string' && VALID.test(stored)) return stored;
  const next = generatePlayerId();
  await writeJson(PLAYER_ID_KEY, next);
  return next;
}
