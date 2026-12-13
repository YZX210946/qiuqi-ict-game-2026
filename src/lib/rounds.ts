/**
 * 每局游玩记录的数据结构与纯逻辑。
 *
 * 只记录「够用来做数据分析」的少量字段，保存在本机，不上传。
 * 与存储实现分离，方便直接用 Node 原生 TypeScript 跑单元测试。
 */

/** 一局的结果。`ended` 用于没有明确胜负、以得分收尾的玩法（例如颜色反应自由模式）。 */
export type RoundOutcome = 'passed' | 'failed' | 'abandoned' | 'ended';

export interface RoundRecord {
  /** 对应 games/index.ts 里的 id。 */
  gameId: string;
  /** 这一局结束的时间戳（毫秒）。 */
  at: number;
  /** 这一局的用时，毫秒。 */
  durationMs: number;
  outcome: RoundOutcome;
  /** 该局的主要成绩，含义由游戏决定：连对题数 / 抓到数量 / 收益 / 用时等。 */
  score?: number;
  /** 本局答对或正确操作的次数。 */
  correct?: number;
  /** 本局错误次数。 */
  errors?: number;
  /** 本局最大连击。 */
  maxCombo?: number;
  /** 本局规格，例如 `4×4`、`25 数字 · 星形`、`10 颗球`。 */
  spec?: string;
  /** 来自随机关卡还是自由模式。 */
  mode?: 'solo' | 'campaign';
}

export const MAX_ROUNDS = 400;

const MAX_DURATION_MS = 6 * 60 * 60 * 1000;
const OUTCOMES: readonly RoundOutcome[] = ['passed', 'failed', 'abandoned', 'ended'];

function finiteNumber(value: unknown): number | undefined {
  const number = Number(value);
  return Number.isFinite(number) ? number : undefined;
}

function optionalCount(value: unknown): number | undefined {
  const number = finiteNumber(value);
  if (number === undefined) return undefined;
  return Math.max(0, Math.round(number));
}

/** 校验从本地读出的单条记录，坏数据直接丢弃，不影响报告。 */
export function normalizeRoundRecord(value: unknown): RoundRecord | null {
  const raw = value as Partial<RoundRecord> | null | undefined;
  if (!raw || typeof raw !== 'object') return null;

  const gameId = typeof raw.gameId === 'string' ? raw.gameId.trim() : '';
  if (!gameId) return null;

  const at = finiteNumber(raw.at);
  if (at === undefined || at <= 0) return null;

  const outcome = OUTCOMES.includes(raw.outcome as RoundOutcome)
    ? (raw.outcome as RoundOutcome)
    : 'ended';

  const duration = finiteNumber(raw.durationMs) ?? 0;
  const durationMs = Math.min(MAX_DURATION_MS, Math.max(0, duration));

  const score = finiteNumber(raw.score);
  const record: RoundRecord = {
    gameId,
    at,
    durationMs,
    outcome,
  };
  if (score !== undefined) record.score = score;
  const correct = optionalCount(raw.correct);
  if (correct !== undefined) record.correct = correct;
  const errors = optionalCount(raw.errors);
  if (errors !== undefined) record.errors = errors;
  const maxCombo = optionalCount(raw.maxCombo);
  if (maxCombo !== undefined) record.maxCombo = maxCombo;
  if (typeof raw.spec === 'string' && raw.spec.trim()) record.spec = raw.spec.trim().slice(0, 40);
  if (raw.mode === 'solo' || raw.mode === 'campaign') record.mode = raw.mode;

  return record;
}

/** 归一化整个列表，并按时间升序排列。 */
export function normalizeRoundList(value: unknown): RoundRecord[] {
  if (!Array.isArray(value)) return [];
  const rounds: RoundRecord[] = [];
  for (const item of value) {
    const record = normalizeRoundRecord(item);
    if (record) rounds.push(record);
  }
  rounds.sort((a, b) => a.at - b.at);
  return rounds;
}

/** 追加一局，并只保留最近的 `max` 条。 */
export function appendRound(
  rounds: readonly RoundRecord[],
  record: RoundRecord,
  max: number = MAX_ROUNDS,
): RoundRecord[] {
  const next = [...rounds, record];
  const limit = Math.max(1, Math.floor(max));
  return next.length > limit ? next.slice(next.length - limit) : next;
}
