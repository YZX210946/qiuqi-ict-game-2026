export const GRID_SIZES = [4, 5, 6] as const;
export type GridSize = (typeof GRID_SIZES)[number];

export const MEMORY_MS = 5000;

export const KEYS_BY_SIZE: Record<GridSize, number> = { 4: 3, 5: 4, 6: 5 };
export const BOMBS_BY_SIZE: Record<GridSize, number> = { 4: 2, 5: 3, 6: 4 };

export interface Cell {
  row: number;
  col: number;
}

export interface KeyPathLevel {
  size: GridSize;
  start: Cell;
  end: Cell;
  keys: Cell[];
  bombs: Cell[];
  /** 生成时使用的一条合法路径，保证关卡一定可解。 */
  solution: Cell[];
}

export function cellKey(cell: Cell): string {
  return `${cell.row},${cell.col}`;
}

export function sameCell(a: Cell, b: Cell): boolean {
  return a.row === b.row && a.col === b.col;
}

export function isAdjacent(a: Cell, b: Cell): boolean {
  return Math.abs(a.row - b.row) + Math.abs(a.col - b.col) === 1;
}

function shuffled<T>(items: readonly T[], random: () => number): T[] {
  const result = [...items];
  for (let index = result.length - 1; index > 0; index -= 1) {
    const swap = Math.floor(random() * (index + 1));
    [result[index], result[swap]] = [result[swap], result[index]];
  }
  return result;
}

function neighbors(cell: Cell, size: number): Cell[] {
  const result: Cell[] = [];
  if (cell.row > 0) result.push({ row: cell.row - 1, col: cell.col });
  if (cell.row < size - 1) result.push({ row: cell.row + 1, col: cell.col });
  if (cell.col > 0) result.push({ row: cell.row, col: cell.col - 1 });
  if (cell.col < size - 1) result.push({ row: cell.row, col: cell.col + 1 });
  return result;
}

function allCells(size: number): Cell[] {
  return Array.from({ length: size * size }, (_, index) => ({
    row: Math.floor(index / size),
    col: index % size,
  }));
}

function chebyshev(a: Cell, b: Cell): number {
  return Math.max(Math.abs(a.row - b.row), Math.abs(a.col - b.col));
}

function quadrantOf(cell: Cell, size: number): number {
  return (cell.row < size / 2 ? 0 : 2) + (cell.col < size / 2 ? 0 : 1);
}

/** 从解路径内部挑选尽量分散、且彼此不贴边的钥匙位置。 */
function chooseSpreadKeys(
  interior: readonly Cell[],
  count: number,
  size: number,
  random: () => number,
  minRequired: number,
): Cell[] | null {
  if (count === 0) return [];
  if (interior.length < count) return null;

  const combinations: Array<{ keys: Cell[]; score: number }> = [];
  const chosen: Cell[] = [];

  const collect = (start: number) => {
    if (chosen.length === count) {
      let minDistance = Infinity;
      let pairDistance = 0;
      let minRow = Infinity;
      let maxRow = -Infinity;
      let minCol = Infinity;
      let maxCol = -Infinity;
      const rows = new Set<number>();
      const cols = new Set<number>();
      const quadrants = new Set<number>();
      for (let index = 0; index < chosen.length; index += 1) {
        const cell = chosen[index];
        rows.add(cell.row);
        cols.add(cell.col);
        quadrants.add(quadrantOf(cell, size));
        minRow = Math.min(minRow, cell.row);
        maxRow = Math.max(maxRow, cell.row);
        minCol = Math.min(minCol, cell.col);
        maxCol = Math.max(maxCol, cell.col);
        for (let other = index + 1; other < chosen.length; other += 1) {
          const distance = chebyshev(cell, chosen[other]);
          minDistance = Math.min(minDistance, distance);
          pairDistance += distance;
        }
      }
      // 钥匙至少要落在三个不同象限，避免整串挤在一角。
      if (minDistance >= minRequired && quadrants.size >= Math.min(3, count)) {
        const spread = maxRow - minRow + (maxCol - minCol);
        combinations.push({
          keys: [...chosen],
          score:
            minDistance * 10_000 +
            quadrants.size * 1_200 +
            (rows.size + cols.size) * 300 +
            spread * 30 +
            pairDistance,
        });
      }
      return;
    }

    for (let index = start; index <= interior.length - (count - chosen.length); index += 1) {
      chosen.push(interior[index]);
      collect(index + 1);
      chosen.pop();
    }
  };

  collect(0);
  if (combinations.length === 0) return null;

  const bestScore = Math.max(...combinations.map((entry) => entry.score));
  const best = combinations.filter((entry) => entry.score === bestScore);
  return best[Math.floor(random() * best.length)].keys;
}

/** 把炸弹放在钥匙附近，再继续拉开距离，让钥匙与炸弹交错分布。 */
function chooseSpreadBombs(
  free: readonly Cell[],
  keys: readonly Cell[],
  count: number,
  size: number,
  random: () => number,
): Cell[] {
  const chosen: Cell[] = [];
  const targetQuadrants = Math.min(4, count);
  const isChosen = (cell: Cell) => chosen.some((item) => sameCell(item, cell));
  const minDistanceToChosen = (cell: Cell) => {
    if (chosen.length === 0) return 99;
    return Math.min(...chosen.map((item) => chebyshev(cell, item)));
  };
  const minDistanceToKeys = (cell: Cell) =>
    Math.min(...keys.map((key) => chebyshev(cell, key)));

  // 先按不同象限挑选，尽量让炸弹落到钥匙周围，而不是挤在同一片区域。
  for (const quadrant of shuffled([0, 1, 2, 3], random)) {
    if (chosen.length >= targetQuadrants) break;
    const candidates = free.filter(
      (cell) =>
        !isChosen(cell) &&
        quadrantOf(cell, size) === quadrant &&
        minDistanceToChosen(cell) >= 2,
    );
    if (candidates.length === 0) continue;
    const nearKeys = candidates.filter((cell) => minDistanceToKeys(cell) <= 2);
    const pool = nearKeys.length > 0 ? nearKeys : candidates;
    const bestDistance = Math.min(...pool.map((cell) => minDistanceToKeys(cell)));
    const best = pool.filter((cell) => minDistanceToKeys(cell) === bestDistance);
    chosen.push(best[Math.floor(random() * best.length)]);
  }

  // 数量还不够时，优先补齐离钥匙较近、彼此又拉得开的空位。
  while (chosen.length < count) {
    const candidates = free.filter((cell) => !isChosen(cell));
    if (candidates.length === 0) break;
    let best: Cell | null = null;
    let bestScore = -Infinity;
    for (const cell of candidates) {
      const score =
        minDistanceToChosen(cell) * 1_000 -
        minDistanceToKeys(cell) * 40 +
        random() * 20;
      if (score > bestScore) {
        bestScore = score;
        best = cell;
      }
    }
    if (!best) break;
    chosen.push(best);
  }
  return chosen;
}

/**
 * 先生成一条随机自避路径，再在路径内部放钥匙、在路径外放炸弹。
 * 钥匙会优先选分散且互不贴边的位置。
 * 因此每一局都保证至少存在一条收集全部钥匙且不碰炸弹的通路，
 * 但不保证通路唯一。
 */
export function createLevel(
  requestedSize: number,
  random: () => number = Math.random,
): KeyPathLevel {
  const size = (GRID_SIZES.includes(requestedSize as GridSize)
    ? requestedSize
    : 4) as GridSize;
  const keyCount = KEYS_BY_SIZE[size];
  const bombCount = BOMBS_BY_SIZE[size];
  const total = size * size;

  for (let attempt = 0; attempt < 600; attempt += 1) {
    const start = {
      row: Math.floor(random() * size),
      col: Math.floor(random() * size),
    };
    const path: Cell[] = [start];
    const used = new Set<string>([cellKey(start)]);
    const targetLength = Math.min(
      total - bombCount - 1,
      keyCount + (size === 4 ? 7 : 9) + Math.floor(random() * 2),
    );

    while (path.length < targetLength) {
      const candidates = neighbors(path[path.length - 1], size).filter(
        (cell) => !used.has(cellKey(cell)),
      );
      if (candidates.length === 0) break;
      const next = candidates[Math.floor(random() * candidates.length)];
      path.push(next);
      used.add(cellKey(next));
    }

    if (path.length < keyCount + 3) continue;

    // 路径本身要纵横铺开，后面的钥匙才有可能分散到不同区域。
    const pathRows = path.map((cell) => cell.row);
    const pathCols = path.map((cell) => cell.col);
    if (
      Math.max(...pathRows) - Math.min(...pathRows) < size - 2 ||
      Math.max(...pathCols) - Math.min(...pathCols) < size - 2
    ) {
      continue;
    }

    const interior = path.slice(1, -1);
    if (interior.length < keyCount) continue;

    const keys = chooseSpreadKeys(
      interior,
      keyCount,
      size,
      random,
      size === 4 ? 3 : 2,
    );
    if (!keys) continue;

    const free = allCells(size).filter((cell) => !used.has(cellKey(cell)));
    if (free.length < bombCount) continue;
    const bombs = chooseSpreadBombs(free, keys, bombCount, size, random);
    const bombQuadrants = new Set(bombs.map((cell) => quadrantOf(cell, size)));
    if (bombQuadrants.size < Math.min(4, bombCount)) continue;

    return {
      size,
      start,
      end: path[path.length - 1],
      keys,
      bombs,
      solution: path,
    };
  }

  // 理论上不会走到这里；退化为一个确定的 4×4 关卡。
  const fallbackPath = [
    { row: 1, col: 1 },
    { row: 0, col: 1 },
    { row: 0, col: 0 },
    { row: 1, col: 0 },
    { row: 2, col: 0 },
    { row: 3, col: 0 },
    { row: 3, col: 1 },
    { row: 3, col: 2 },
    { row: 3, col: 3 },
    { row: 2, col: 3 },
    { row: 1, col: 3 },
    { row: 0, col: 3 },
    { row: 0, col: 2 },
    { row: 1, col: 2 },
  ];
  return {
    size: 4,
    start: fallbackPath[0],
    end: fallbackPath[fallbackPath.length - 1],
    keys: [
      { row: 0, col: 0 },
      { row: 3, col: 0 },
      { row: 0, col: 3 },
    ],
    bombs: [
      { row: 2, col: 1 },
      { row: 2, col: 2 },
    ],
    solution: fallbackPath,
  };
}
