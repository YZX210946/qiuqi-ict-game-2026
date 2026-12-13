/**
 * 数织（Nonogram / Picross）的纯逻辑。
 *
 * 玩家要根据每行、每列的数字线索，推断出哪些格子要涂黑。
 * 这里只负责生成题目、计算线索和判断是否完成，不依赖 React。
 */

export interface NonogramPuzzle {
  width: number;
  height: number;
  solution: boolean[][];
  rowClues: number[][];
  colClues: number[][];
}

export const NONOGRAM_MIN = 6;
export const NONOGRAM_MAX = 10;

export function clampNonogramSize(value: number): number {
  return Math.max(NONOGRAM_MIN, Math.min(NONOGRAM_MAX, Math.floor(value)));
}

export function createEmptyGrid(width: number, height: number): boolean[][] {
  return Array.from({ length: height }, () => Array.from({ length: width }, () => false));
}

/** 把一行连续涂黑的段转换成线索，例如 ■■□■ -> [2, 1]。 */
export function cluesForLine(line: readonly boolean[]): number[] {
  const clues: number[] = [];
  let run = 0;
  for (const filled of line) {
    if (filled) {
      run += 1;
    } else if (run > 0) {
      clues.push(run);
      run = 0;
    }
  }
  if (run > 0) clues.push(run);
  return clues.length > 0 ? clues : [0];
}

function sameClues(left: readonly number[], right: readonly number[]): boolean {
  return left.length === right.length && left.every((value, index) => value === right[index]);
}

export type LineStatus = 'pending' | 'correct' | 'wrong';

/**
 * 判断一行/一列目前的状态：
 * - correct：当前连续段已经和线索完全一致；
 * - wrong：无论后面怎么补，都不可能再满足线索；
 * - pending：还可能有解，需要继续填。
 */
export function lineStatus(line: readonly boolean[], clue: readonly number[]): LineStatus {
  if (sameClues(cluesForLine(line), clue)) return 'correct';

  const length = line.length;
  for (let mask = 0; mask < 1 << length; mask += 1) {
    const pattern = Array.from({ length }, (_, index) => Boolean(mask & (1 << index)));
    if (!sameClues(cluesForLine(pattern), clue)) continue;
    let compatible = true;
    for (let index = 0; index < length; index += 1) {
      if (line[index] && !pattern[index]) {
        compatible = false;
        break;
      }
    }
    if (compatible) return 'pending';
  }
  return 'wrong';
}

export function isSolved(
  fills: readonly boolean[][],
  rowClues: readonly number[][],
  colClues: readonly number[][],
): boolean {
  const height = rowClues.length;
  const width = colClues.length;
  if (fills.length !== height) return false;
  for (let row = 0; row < height; row += 1) {
    if (!sameClues(cluesForLine(fills[row] ?? []), rowClues[row])) return false;
  }
  for (let column = 0; column < width; column += 1) {
    const line = fills.map((row) => Boolean(row[column]));
    if (!sameClues(cluesForLine(line), colClues[column])) return false;
  }
  return true;
}

/**
 * 随机生成一张图案并计算线索。
 * 保证每行、每列至少有一个涂黑格，避免出现无意义的空行空列。
 */
export function createPuzzle(
  width: number,
  height: number,
  random: () => number = Math.random,
): NonogramPuzzle {
  const safeWidth = clampNonogramSize(width);
  const safeHeight = clampNonogramSize(height);
  const density = 0.42 + random() * 0.16;
  const solution = Array.from({ length: safeHeight }, () =>
    Array.from({ length: safeWidth }, () => random() < density),
  );

  for (let row = 0; row < safeHeight; row += 1) {
    if (!solution[row].some(Boolean)) {
      solution[row][Math.floor(random() * safeWidth)] = true;
    }
  }
  for (let column = 0; column < safeWidth; column += 1) {
    if (!solution.some((row) => row[column])) {
      solution[Math.floor(random() * safeHeight)][column] = true;
    }
  }

  return {
    width: safeWidth,
    height: safeHeight,
    solution,
    rowClues: solution.map((row) => cluesForLine(row)),
    colClues: Array.from({ length: safeWidth }, (_, column) =>
      cluesForLine(solution.map((row) => row[column])),
    ),
  };
}
