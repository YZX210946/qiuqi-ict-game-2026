/**
 * 颜色反应：关卡生成规则。
 *
 * 每一关随机出现 2–6 个颜色按钮，按钮颜色互不重复；
 * 上方文字描述其中一种颜色，但文字本身用另一种颜色显示（不使用黑色，
 * 也永远与文字描述的颜色不同），并且这个文字颜色一定能在下方按钮中找到，
 * 形成一层轻量的 Stroop 干扰。关卡没有上限，直到答错或超时结束。
 */

export interface ColorToken {
  id: string;
  /** 汉字提示，例如「蓝」。 */
  label: string;
  /** 按钮与文字共用的颜色。 */
  hex: string;
  /** 文字提示使用的颜色，与按钮完全一致，避免额外明暗差。 */
  textHex: string;
}

export const COLOR_PALETTE: readonly ColorToken[] = [
  { id: 'red', label: '红', hex: '#FF6F5E', textHex: '#FF6F5E' },
  { id: 'orange', label: '橙', hex: '#FFA23F', textHex: '#FFA23F' },
  { id: 'yellow', label: '黄', hex: '#FFCE45', textHex: '#FFCE45' },
  { id: 'green', label: '绿', hex: '#5FD07A', textHex: '#5FD07A' },
  { id: 'blue', label: '蓝', hex: '#57ABF7', textHex: '#57ABF7' },
  { id: 'purple', label: '紫', hex: '#A982F5', textHex: '#A982F5' },
  { id: 'black', label: '黑', hex: '#2D2A25', textHex: '#2D2A25' },
];

/** 记录上一关，用来控制按钮数量、文字颜色和描述文字的出现频率。 */
export interface ChallengeMemory {
  count: number;
  promptColorId: string;
  /** 最近 9 次题目描述颜色的 id，用于限制连续/密集出现。 */
  promptHistory: string[];
}

export interface ColorChallenge {
  level: number;
  /** 文字描述的颜色，也是正确按钮的颜色。 */
  prompt: ColorToken;
  /** 文字实际使用的颜色：不是黑色，且与 prompt 不同。 */
  promptColor: ColorToken;
  /** 本关按钮颜色，数量 2–6，颜色互不重复，顺序已随机化。 */
  buttons: readonly ColorToken[];
  /** 正确按钮在 buttons 中的下标。 */
  answerIndex: number;
}

export function buttonSetSignature(ids: readonly string[]): string {
  return [...ids].sort().join('|');
}

export function challengeMemory(
  challenge: ColorChallenge,
  previous?: ChallengeMemory,
): ChallengeMemory {
  return {
    count: challenge.buttons.length,
    promptColorId: challenge.promptColor.id,
    promptHistory: [...(previous?.promptHistory ?? []), challenge.prompt.id].slice(-9),
  };
}

function shuffled<T>(items: readonly T[], random: () => number): T[] {
  const result = [...items];
  for (let index = result.length - 1; index > 0; index -= 1) {
    const swap = Math.floor(random() * (index + 1));
    [result[index], result[swap]] = [result[swap], result[index]];
  }
  return result;
}

/** 随机 2–6 个按钮，且与上一关数量不同。 */
function pickButtonCount(random: () => number, previousCount?: number): number {
  const count = 2 + Math.floor(random() * 5);
  if (previousCount === undefined || count !== previousCount) return count;
  // 在剩余 4 个数量里向前偏移，确保不会连续两关一样多。
  return 2 + ((count - 2 + 1 + Math.floor(random() * 4)) % 5);
}

/**
 * 生成第 level 关（从 1 开始）的题目。
 * 默认使用 Math.random，因此每次游玩同一关的配色和数量都可能不同；
 * 测试时可传入自定义随机函数固定结果。
 */
export function getLevelChallenge(
  level: number,
  random: () => number = Math.random,
  previous?: ChallengeMemory,
): ColorChallenge {
  const safeLevel = Math.max(1, Math.floor(level));
  const count = pickButtonCount(random, previous?.count);

  // 同一个描述颜色不能连续出现三次，也不能在任意十题里出现四次。
  const history = previous?.promptHistory ?? [];
  const blockedPromptIds = new Set(
    COLOR_PALETTE.filter((color) => {
      const consecutive = history.slice(-2).every((id) => id === color.id);
      const inRecentTen = history
        .slice(-9)
        .filter((id) => id === color.id).length;
      return consecutive || inRecentTen >= 3;
    }).map((color) => color.id),
  );
  const promptCandidates = COLOR_PALETTE.filter(
    (color) => !blockedPromptIds.has(color.id),
  );
  const promptPool = promptCandidates.length > 0 ? promptCandidates : COLOR_PALETTE;
  const prompt = promptPool[Math.floor(random() * promptPool.length)];
  const candidates = COLOR_PALETTE.filter(
    (color) => color.id !== prompt.id && color.id !== 'black',
  );
  const promptColor = (() => {
    let candidate = candidates[Math.floor(random() * candidates.length)];
    if (previous && candidate.id === previous.promptColorId && candidates.length > 1) {
      candidate = candidates.find((color) => color.id !== previous.promptColorId) ?? candidate;
    }
    return candidate;
  })();

  // 文字颜色本身也作为一个按钮出现，保证字体颜色一定对应下方某个按钮。
  const distractors = shuffled(
    COLOR_PALETTE.filter(
      (color) => color.id !== prompt.id && color.id !== promptColor.id,
    ),
    random,
  ).slice(0, count - 2);
  const buttons = shuffled([prompt, promptColor, ...distractors], random);

  return {
    level: safeLevel,
    prompt,
    promptColor,
    buttons,
    answerIndex: buttons.findIndex((color) => color.id === prompt.id),
  };
}

/** 每关反应时间：2 秒。 */
export const REACTION_MS = 2000;
