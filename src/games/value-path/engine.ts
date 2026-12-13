import {
  OPERATION_LEVEL_BANK,
  type OperationLevelTemplate,
} from './operationLevels.ts';

export const GRID_SIZES = [4, 5, 6] as const;
export type GridSize = (typeof GRID_SIZES)[number];

interface RandomSource {
  (): number;
}

export interface Cell {
  row: number;
  col: number;
}

export interface ValuePathLevel {
  size: GridSize;
  start: Cell;
  end: Cell;
  /** 每个普通格的运算符：+ / − / × / ÷。 */
  operators: string[][];
  /** 运算符右侧的数字。 */
  operands: number[][];
  /** 离线校验过的最优路径。 */
  solution: Cell[];
  optimalScore: number;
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

/** 对当前收益应用一个格子的运算符。 */
export function applyOperation(
  score: number,
  operator: string,
  operand: number,
): number {
  if (operator === '+' ) return score + operand;
  if (operator === '−' || operator === '-') return score - operand;
  if (operator === '×' || operator === '*') return score * operand;
  if (operator === '÷' || operator === '/') {
    return operand === 0 ? score : score / operand;
  }
  return score;
}

/** 计算一条路径的收益：从 0 开始，依次应用起点之后的普通格运算。 */
export function pathScore(level: ValuePathLevel, path: readonly Cell[]): number {
  let score = 0;
  for (let index = 1; index < path.length; index += 1) {
    const cell = path[index];
    if (sameCell(cell, level.end)) break;
    score = applyOperation(
      score,
      level.operators[cell.row]?.[cell.col] ?? '+',
      level.operands[cell.row]?.[cell.col] ?? 0,
    );
  }
  return Math.round(score * 1000) / 1000;
}

/** 达到最优收益的 75% 即视为通关。 */
export function meetsValuePathTarget(
  score: number,
  optimalScore: number,
): boolean {
  if (optimalScore > 0) return score * 4 >= optimalScore * 3;
  return score >= optimalScore;
}

function cloneLevel(template: OperationLevelTemplate): ValuePathLevel {
  return {
    size: template.size,
    start: { ...template.start },
    end: { ...template.end },
    operators: template.operators.map((row) => [...row]),
    operands: template.operands.map((row) => [...row]),
    solution: template.solution.map((cell) => ({ ...cell })),
    optimalScore: template.optimalScore,
  };
}

function bestPathForLevel(
  level: ValuePathLevel,
): { solution: Cell[]; score: number } | null {
  const size = level.size;
  const end = level.end;
  let bestScore = -Infinity;
  let bestPath: Cell[] | null = null;
  const seen = new Set<string>([cellKey(level.start)]);
  const path: Cell[] = [{ ...level.start }];

  const walk = (cell: Cell, score: number) => {
    if (sameCell(cell, end)) {
      if (score > bestScore + 0.0001) {
        bestScore = score;
        bestPath = path.map((item) => ({ ...item }));
      }
      return;
    }
    const nexts = [
      { row: cell.row - 1, col: cell.col },
      { row: cell.row + 1, col: cell.col },
      { row: cell.row, col: cell.col - 1 },
      { row: cell.row, col: cell.col + 1 },
    ];
    for (const next of nexts) {
      if (next.row < 0 || next.row >= size || next.col < 0 || next.col >= size) {
        continue;
      }
      const key = cellKey(next);
      if (seen.has(key)) continue;
      seen.add(key);
      path.push(next);
      walk(
        next,
        sameCell(next, end)
          ? score
          : applyOperation(
              score,
              level.operators[next.row][next.col],
              level.operands[next.row][next.col],
            ),
      );
      path.pop();
      seen.delete(key);
    }
  };

  walk(level.start, 0);
  if (!bestPath || !(bestScore > 0)) return null;
  return {
    solution: bestPath,
    score: Math.round(bestScore * 1000) / 1000,
  };
}

function randomOperand(
  operator: string,
  random: RandomSource,
): number {
  if (operator === '×') return 2 + Math.floor(random() * 2);
  if (operator === '÷') return 2 + Math.floor(random() * 3);
  return 1 + Math.floor(random() * 9);
}

function makeRandomLevel(
  size: 4 | 5,
  random: RandomSource,
): ValuePathLevel | null {
  for (let attempt = 0; attempt < 80; attempt += 1) {
    const start = {
      row: Math.floor(random() * size),
      col: Math.floor(random() * size),
    };
    let end = {
      row: Math.floor(random() * size),
      col: Math.floor(random() * size),
    };
    if (sameCell(start, end)) continue;
    if (Math.abs(start.row - end.row) + Math.abs(start.col - end.col) < 3) {
      continue;
    }

    const operators = Array.from({ length: size }, () =>
      Array.from({ length: size }, () => '+'),
    );
    const operands = Array.from({ length: size }, () =>
      Array.from({ length: size }, () => 0),
    );
    for (let row = 0; row < size; row += 1) {
      for (let col = 0; col < size; col += 1) {
        const cell = { row, col };
        const isStart = sameCell(cell, start);
        const isEnd = sameCell(cell, end);
        if (isStart || isEnd) continue;
        const roll = random();
        const operator =
          roll < 0.48 ? '+' : roll < 0.75 ? '−' : roll < 0.9 ? '×' : '÷';
        operators[row][col] = operator;
        operands[row][col] = randomOperand(operator, random);
      }
    }

    // 起点四邻不能是 × / ÷，避免初始收益 0 被乘除“吃掉”。
    for (const next of [
      { row: start.row - 1, col: start.col },
      { row: start.row + 1, col: start.col },
      { row: start.row, col: start.col - 1 },
      { row: start.row, col: start.col + 1 },
    ]) {
      if (next.row < 0 || next.row >= size || next.col < 0 || next.col >= size) {
        continue;
      }
      if (sameCell(next, end)) continue;
      if (
        operators[next.row][next.col] === '×' ||
        operators[next.row][next.col] === '÷'
      ) {
        operators[next.row][next.col] = random() < 0.5 ? '+' : '−';
        operands[next.row][next.col] = 1 + Math.floor(random() * 9);
      }
    }

    // 每局至少保留一个乘法和一个除法格，避免小规格重复成纯加减题。
    const eligible: Cell[] = [];
    let multiplyCount = 0;
    let divideCount = 0;
    for (let row = 0; row < size; row += 1) {
      for (let col = 0; col < size; col += 1) {
        const cell = { row, col };
        if (sameCell(cell, start) || sameCell(cell, end)) continue;
        const nearStart =
          Math.abs(row - start.row) + Math.abs(col - start.col) === 1;
        if (!nearStart) eligible.push(cell);
        if (operators[row][col] === '×') multiplyCount += 1;
        if (operators[row][col] === '÷') divideCount += 1;
      }
    }
    if (eligible.length >= 2) {
      if (multiplyCount === 0) {
        const cell = eligible[Math.floor(random() * eligible.length)];
        operators[cell.row][cell.col] = '×';
        operands[cell.row][cell.col] = 2 + Math.floor(random() * 2);
      }
      if (divideCount === 0) {
        const remaining = eligible.filter(
          (cell) =>
            !(
              operators[cell.row][cell.col] === '×' &&
              operands[cell.row][cell.col] <= 3
            ),
        );
        const cell =
          remaining[Math.floor(random() * Math.max(1, remaining.length))] ??
          eligible[0];
        operators[cell.row][cell.col] = '÷';
        operands[cell.row][cell.col] = 2 + Math.floor(random() * 3);
      }
    }

    const level: ValuePathLevel = {
      size,
      start,
      end,
      operators,
      operands,
      solution: [],
      optimalScore: 0,
    };
    const best = bestPathForLevel(level);
    if (!best) continue;
    level.solution = best.solution;
    level.optimalScore = best.score;
    return level;
  }
  return null;
}

/** 从预生成且已校验最优解的关卡库中随机取一局；小规格每次现场随机生成。 */
export function createLevel(
  requestedSize: number,
  random: () => number = Math.random,
): ValuePathLevel {
  const size = (GRID_SIZES.includes(requestedSize as GridSize)
    ? requestedSize
    : 4) as GridSize;
  if (size === 4 || size === 5) {
    const generated = makeRandomLevel(size, random);
    if (generated) return generated;
  }
  const bank = OPERATION_LEVEL_BANK[size];
  const template = bank[Math.floor(random() * bank.length)] ?? bank[0];
  return cloneLevel(template);
}
