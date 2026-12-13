/**
 * 滑块拼图（3×3 / 4×4 / 5×5）的纯逻辑，不依赖 React。
 *
 * 棋盘用长度 size² 的数组表示，按行优先排列：
 *   3×3: [1, 2, 3, 4, 5, 6, 7, 8, 0]
 * 0 代表右下角的空格。
 */

export const PUZZLE_SIZES = [3, 4, 5] as const;
export type PuzzleSize = (typeof PUZZLE_SIZES)[number];

function clampSize(size: number): number {
  return Math.max(3, Math.min(5, Math.floor(size)));
}

export function tileCount(size: number): number {
  return clampSize(size) ** 2;
}

export function createSolvedBoard(size: number): number[] {
  const total = tileCount(size);
  return Array.from({ length: total }, (_, index) =>
    index === total - 1 ? 0 : index + 1,
  );
}

export function getBlankIndex(board: readonly number[]): number {
  return board.indexOf(0);
}

export function neighborsOf(index: number, size: number): number[] {
  const safeSize = clampSize(size);
  const row = Math.floor(index / safeSize);
  const col = index % safeSize;
  const result: number[] = [];
  if (row > 0) result.push(index - safeSize);
  if (row < safeSize - 1) result.push(index + safeSize);
  if (col > 0) result.push(index - 1);
  if (col < safeSize - 1) result.push(index + 1);
  return result;
}

/** 该位置的拼图块是否与空格相邻（可以滑动）。 */
export function canMove(board: readonly number[], index: number, size: number): boolean {
  const safeSize = clampSize(size);
  const total = safeSize * safeSize;
  if (!Number.isInteger(index) || index < 0 || index >= total) return false;
  if (board[index] === 0) return false;
  const blank = getBlankIndex(board);
  const row = Math.floor(index / safeSize);
  const col = index % safeSize;
  const blankRow = Math.floor(blank / safeSize);
  const blankCol = blank % safeSize;
  return Math.abs(row - blankRow) + Math.abs(col - blankCol) === 1;
}

/** 把 index 处的拼图块滑进空格；不合法时返回 null。 */
export function moveTile(
  board: readonly number[],
  index: number,
  size: number,
): number[] | null {
  if (!canMove(board, index, size)) return null;
  const next = board.slice();
  const blank = getBlankIndex(board);
  next[blank] = next[index];
  next[index] = 0;
  return next;
}

export function isSolved(board: readonly number[], size: number): boolean {
  const total = tileCount(size);
  if (board.length !== total) return false;
  return board.every((value, index) =>
    index === total - 1 ? value === 0 : value === index + 1,
  );
}

/** 逆序数 + 空格行数判定可解性，奇数阶与偶数阶规则不同。 */
export function isSolvable(board: readonly number[], size: number): boolean {
  const safeSize = clampSize(size);
  const tiles = board.filter((value) => value !== 0);
  let inversions = 0;
  for (let i = 0; i < tiles.length; i += 1) {
    for (let j = i + 1; j < tiles.length; j += 1) {
      if (tiles[i] > tiles[j]) inversions += 1;
    }
  }
  if (safeSize % 2 === 1) return inversions % 2 === 0;
  const blank = getBlankIndex(board);
  const blankRowFromBottom = safeSize - Math.floor(blank / safeSize);
  return (inversions + blankRowFromBottom) % 2 === 1;
}

function misplacedCount(board: readonly number[]): number {
  return board.reduce(
    (total, value, index) => (value !== 0 && value !== index + 1 ? total + 1 : total),
    0,
  );
}

/**
 * 从已复原状态随机游走，保证每次打乱都可解，并且不会太接近完成。
 * 传入固定 random 可用于测试。
 */
export function shuffleBoard(
  size: number,
  random: () => number = Math.random,
  steps = Math.max(90, tileCount(size) * 11),
): number[] {
  const safeSize = clampSize(size);
  const total = safeSize * safeSize;
  const minimumMisplaced = Math.max(4, Math.ceil((total - 1) * 0.45));

  for (let attempt = 0; attempt < 12; attempt += 1) {
    const board = createSolvedBoard(safeSize);
    let blank = total - 1;
    let previousBlank = -1;

    for (let step = 0; step < steps; step += 1) {
      const candidates = neighborsOf(blank, safeSize).filter(
        (index) => index !== previousBlank,
      );
      const next = candidates[Math.floor(random() * candidates.length)];
      board[blank] = board[next];
      board[next] = 0;
      previousBlank = blank;
      blank = next;
    }

    if (!isSolved(board, safeSize) && misplacedCount(board) >= minimumMisplaced) {
      return board;
    }
  }

  // 极端情况下兜底：只走一步，保证可解且未完成。
  const board = createSolvedBoard(safeSize);
  const blank = total - 1;
  const swap = blank - 1;
  board[blank] = board[swap];
  board[swap] = 0;
  return board;
}
