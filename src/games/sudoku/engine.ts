/**
 * 数独（只考虑行、列约束）。
 *
 * 盘面大小随机 4–8，每行、每列都必须恰好出现一次 1–size；
 * 不划分宫格，也不做宫约束。生成方式保证初始题目至少有一个解。
 */

export interface SudokuCell {
  value: number;
  given: boolean;
}

export interface SudokuBoard {
  size: number;
  cells: SudokuCell[][];
  /** 完整解，用于放弃时展示正确答案。 */
  solution: number[][];
}

export type Grid = SudokuCell[][];

function shuffle<T>(items: readonly T[], random: () => number): T[] {
  const result = [...items];
  for (let index = result.length - 1; index > 0; index -= 1) {
    const swap = Math.floor(random() * (index + 1));
    [result[index], result[swap]] = [result[swap], result[index]];
  }
  return result;
}

/** 4×4 到 8×8 之间随机，尽量不和上一局重复。 */
export function randomSudokuSize(random: () => number = Math.random, previous?: number): number {
  let size = 4 + Math.floor(random() * 5);
  if (previous !== undefined && size === previous) {
    size = 4 + ((size - 4 + 1 + Math.floor(random() * 4)) % 5);
  }
  return size;
}

/** 通过循环拉丁方 + 行/列/数字置换生成一个合法解。 */
export function createSolvedBoard(size: number, random: () => number = Math.random): number[][] {
  const rows = shuffle(Array.from({ length: size }, (_, index) => index), random);
  const columns = shuffle(Array.from({ length: size }, (_, index) => index), random);
  const symbols = shuffle(Array.from({ length: size }, (_, index) => index), random);

  return rows.map((row) =>
    columns.map((column) => symbols[(row + column) % size] + 1),
  );
}

/**
 * 生成带空格的题目。
 * 从完整解里随机挖空，并保证每行、每列至少保留一个提示数字。
 */
export function createPuzzle(size: number, random: () => number = Math.random): SudokuBoard {
  const solution = createSolvedBoard(size, random);
  const cells: Grid = solution.map((row) =>
    row.map((value) => ({ value, given: true })),
  );

  const rowCounts = Array.from({ length: size }, () => size);
  const columnCounts = Array.from({ length: size }, () => size);
  const positions = shuffle(
    Array.from({ length: size * size }, (_, index) => index),
    random,
  );
  const blankRatio = 0.55 + random() * 0.12;
  let blanks = Math.floor(size * size * blankRatio);

  for (const position of positions) {
    if (blanks <= 0) break;
    const row = Math.floor(position / size);
    const column = position % size;
    if (rowCounts[row] <= 1 || columnCounts[column] <= 1) continue;
    cells[row][column] = { value: 0, given: false };
    rowCounts[row] -= 1;
    columnCounts[column] -= 1;
    blanks -= 1;
  }

  return { size, cells, solution };
}

/** 标出所有在行或列里重复的数字。 */
export function findConflicts(cells: Grid): boolean[][] {
  const size = cells.length;
  const conflicts = Array.from({ length: size }, () => Array<boolean>(size).fill(false));

  for (let row = 0; row < size; row += 1) {
    const positions = new Map<number, number[]>();
    for (let column = 0; column < size; column += 1) {
      const value = cells[row][column].value;
      if (value <= 0) continue;
      const list = positions.get(value) ?? [];
      list.push(column);
      positions.set(value, list);
    }
    for (const list of positions.values()) {
      if (list.length > 1) {
        for (const column of list) conflicts[row][column] = true;
      }
    }
  }

  for (let column = 0; column < size; column += 1) {
    const positions = new Map<number, number[]>();
    for (let row = 0; row < size; row += 1) {
      const value = cells[row][column].value;
      if (value <= 0) continue;
      const list = positions.get(value) ?? [];
      list.push(row);
      positions.set(value, list);
    }
    for (const list of positions.values()) {
      if (list.length > 1) {
        for (const row of list) conflicts[row][column] = true;
      }
    }
  }

  return conflicts;
}

export function countFilled(cells: Grid): number {
  let filled = 0;
  for (const row of cells) {
    for (const cell of row) {
      if (cell.value > 0) filled += 1;
    }
  }
  return filled;
}

/** 填满且每行每列都没有重复，才算完成。 */
export function isSolved(cells: Grid): boolean {
  const size = cells.length;
  if (countFilled(cells) < size * size) return false;
  return findConflicts(cells).every((row) => row.every((conflict) => !conflict));
}
