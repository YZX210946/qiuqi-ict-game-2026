/**
 * 舒尔特游戏的布局生成，纯函数、不依赖 React。
 *
 * 目标是让同一套数字按不同轮廓排布：
 * - 方格：5×5 / 6×6 / 7×7 / 8×8
 * - 圆形：同心圆环
 * - 星形：五角星轮廓（数字多时用内外两圈）
 * - 螺旋：等距阿基米德螺旋
 *
 * 所有坐标都归一化到 0–1，组件再按棋盘尺寸换算成像素。
 */

export type SchulteShape = 'grid' | 'circle' | 'star' | 'spiral';

export interface SchultePoint {
  /** 中心点归一化坐标 */
  x: number;
  y: number;
  /** 按钮直径（相对棋盘边长的比例） */
  size: number;
}

export interface SchulteLayout {
  shape: SchulteShape;
  count: number;
  points: SchultePoint[];
  /** 螺旋的辅助虚线点；其他轮廓用背景装饰。 */
  guides?: Array<{ x: number; y: number }>;
}

export interface SchulteRound {
  shape: SchulteShape;
  count: number;
}

export const SHAPE_LABELS: Record<SchulteShape, string> = {
  grid: '方格',
  circle: '圆形',
  star: '星形',
  spiral: '螺旋',
};

/** 可选的数字数量。四种轮廓都支持这四档。 */
export const SCHULTE_COUNTS = [25, 36, 49, 64] as const;

export const SHAPES: readonly SchulteShape[] = ['grid', 'circle', 'star', 'spiral'];

export function pickSchulteRound(
  random: () => number = Math.random,
  shape?: SchulteShape,
): SchulteRound {
  const chosenShape = shape ?? SHAPES[Math.floor(random() * SHAPES.length)];
  const count = SCHULTE_COUNTS[Math.floor(random() * SCHULTE_COUNTS.length)];
  return { shape: chosenShape, count };
}

/**
 * 按当前点位的最小间距自动放大数字按钮：
 * 点排得越密，按钮越大，但始终保留一点间隙。
 */
function withAdaptiveSize(
  points: Array<{ x: number; y: number }>,
  maxSize: number,
  factor = 0.86,
): SchultePoint[] {
  let minimum = Number.POSITIVE_INFINITY;
  for (let first = 0; first < points.length; first += 1) {
    for (let second = first + 1; second < points.length; second += 1) {
      minimum = Math.min(
        minimum,
        Math.hypot(points[first].x - points[second].x, points[first].y - points[second].y),
      );
    }
  }
  const size = Math.min(maxSize, Math.max(0.04, minimum * factor));
  return points.map((point) => ({ ...point, size }));
}

/** 把 total 个点按权重分配到各圈，保证每圈至少 minimum 个。 */
function allocate(total: number, weights: number[], minimum: number): number[] {
  const weightSum = weights.reduce((sum, weight) => sum + weight, 0);
  const counts = weights.map((weight) =>
    Math.max(minimum, Math.floor((total * weight) / weightSum)),
  );

  let difference = total - counts.reduce((sum, value) => sum + value, 0);
  let index = counts.length - 1;
  while (difference > 0) {
    counts[index % counts.length] += 1;
    difference -= 1;
    index += 1;
  }
  while (difference < 0) {
    const target = counts.findIndex((value) => value > minimum);
    if (target < 0) break;
    counts[target] -= 1;
    difference += 1;
  }
  return counts;
}

function gridLayout(count: number): SchultePoint[] {
  const side = Math.max(2, Math.round(Math.sqrt(count)));
  const step = 1 / side;
  const size = step * 0.84;
  const points: SchultePoint[] = [];
  for (let row = 0; row < side; row += 1) {
    for (let col = 0; col < side; col += 1) {
      if (points.length >= count) break;
      points.push({ x: (col + 0.5) * step, y: (row + 0.5) * step, size });
    }
  }
  return points;
}

function circleLayout(count: number): SchultePoint[] {
  const rings = count <= 36 ? 3 : 4;
  const raw: Array<{ x: number; y: number }> = [{ x: 0.5, y: 0.5 }];
  const ringCounts = allocate(count - 1, Array.from({ length: rings }, (_, i) => i + 1), 3);
  const innerRadius = 0.16;
  const outerRadius = 0.46;

  for (let ring = 0; ring < rings; ring += 1) {
    const ringRadius =
      innerRadius + ((outerRadius - innerRadius) * ring) / Math.max(1, rings - 1);
    const ringCount = ringCounts[ring];
    const offset = -Math.PI / 2 + ring * 0.36;
    for (let index = 0; index < ringCount; index += 1) {
      const angle = offset + (index / ringCount) * Math.PI * 2;
      raw.push({
        x: 0.5 + Math.cos(angle) * ringRadius,
        y: 0.5 + Math.sin(angle) * ringRadius,
      });
    }
  }
  return withAdaptiveSize(raw, count >= 64 ? 0.088 : count >= 49 ? 0.096 : 0.108);
}

interface StarVertex {
  x: number;
  y: number;
}

function starPolygon(scale = 1): StarVertex[] {
  const outer = 0.49 * scale;
  const inner = 0.21 * scale;
  const vertices: StarVertex[] = [];
  for (let index = 0; index < 10; index += 1) {
    const angle = -Math.PI / 2 + (index * Math.PI) / 5;
    const radius = index % 2 === 0 ? outer : inner;
    vertices.push({ x: 0.5 + Math.cos(angle) * radius, y: 0.5 + Math.sin(angle) * radius });
  }
  return vertices;
}

function isInsidePolygon(x: number, y: number, polygon: StarVertex[]): boolean {
  let inside = false;
  for (let first = 0, second = polygon.length - 1; first < polygon.length; second = first, first += 1) {
    const a = polygon[first];
    const b = polygon[second];
    const intersects =
      a.y > y !== b.y > y &&
      x < ((b.x - a.x) * (y - a.y)) / (b.y - a.y || Number.EPSILON) + a.x;
    if (intersects) inside = !inside;
  }
  return inside;
}

/** 沿星形轮廓等距取点，数字边缘会大致贴合星形。 */
function pointsAlongStar(scale: number, count: number, offset = 0.5): StarVertex[] {
  const polygon = starPolygon(scale);
  const segments: Array<{ from: StarVertex; to: StarVertex; start: number; length: number }> = [];
  let total = 0;
  for (let index = 0; index < polygon.length; index += 1) {
    const from = polygon[index];
    const to = polygon[(index + 1) % polygon.length];
    const length = Math.hypot(to.x - from.x, to.y - from.y);
    segments.push({ from, to, start: total, length });
    total += length;
  }

  const points: StarVertex[] = [];
  for (let index = 0; index < count; index += 1) {
    const target = ((((index + offset) % count) / count) * total);
    let segment = 0;
    while (segment < segments.length - 1 && segments[segment + 1].start <= target) {
      segment += 1;
    }
    const item = segments[segment];
    const ratio = (target - item.start) / item.length;
    points.push({
      x: item.from.x + (item.to.x - item.from.x) * ratio,
      y: item.from.y + (item.to.y - item.from.y) * ratio,
    });
  }
  return points;
}

/** 在星形内部用最远点采样填充剩余数字。 */
function fillInsideStar(scale: number, count: number): StarVertex[] {
  const polygon = starPolygon(scale);
  const step = 0.025;
  const candidates: StarVertex[] = [];
  for (let y = step / 2; y < 1; y += step) {
    for (let x = step / 2; x < 1; x += step) {
      if (isInsidePolygon(x, y, polygon)) candidates.push({ x, y });
    }
  }

  const selected: StarVertex[] = [{ x: 0.5, y: 0.5 }];
  const nearest = candidates.map((point) => Math.hypot(point.x - 0.5, point.y - 0.5));
  while (selected.length < count && candidates.length > 0) {
    let bestIndex = 0;
    for (let index = 1; index < candidates.length; index += 1) {
      if (nearest[index] > nearest[bestIndex]) bestIndex = index;
    }
    const chosen = candidates[bestIndex];
    selected.push(chosen);
    for (let index = 0; index < candidates.length; index += 1) {
      nearest[index] = Math.min(
        nearest[index],
        Math.hypot(candidates[index].x - chosen.x, candidates[index].y - chosen.y),
      );
    }
  }
  return selected;
}

/**
 * 星形由一圈贴在星形轮廓上的数字 + 内部填充组成，
 * 这样最外圈的按钮边缘会大致勾出星形。
 */
function starLayout(count: number): SchultePoint[] {
  const polygon = starPolygon(1);
  const step = 0.02;
  const candidates: StarVertex[] = [];
  for (let y = step / 2; y < 1; y += step) {
    for (let x = step / 2; x < 1; x += step) {
      if (isInsidePolygon(x, y, polygon)) candidates.push({ x, y });
    }
  }

  const selected: StarVertex[] = [{ x: 0.5, y: 0.5 }];
  const nearest = candidates.map((point) => Math.hypot(point.x - 0.5, point.y - 0.5));
  while (selected.length < count && candidates.length > 0) {
    let bestIndex = 0;
    for (let index = 1; index < candidates.length; index += 1) {
      if (nearest[index] > nearest[bestIndex]) bestIndex = index;
    }
    const chosen = candidates[bestIndex];
    selected.push(chosen);
    for (let index = 0; index < candidates.length; index += 1) {
      nearest[index] = Math.min(
        nearest[index],
        Math.hypot(candidates[index].x - chosen.x, candidates[index].y - chosen.y),
      );
    }
  }

  const scaled = selected.map((point) => ({
    x: 0.5 + (point.x - 0.5) * 0.94,
    y: 0.5 + (point.y - 0.5) * 0.94,
  }));
  return withAdaptiveSize(scaled, 0.115, 0.9);
}

function spiralLayout(count: number): { points: SchultePoint[]; guides: Array<{ x: number; y: number }> } {
  const turns = count <= 25 ? 2.7 : count <= 36 ? 3.0 : count <= 49 ? 3.4 : 3.7;
  const radiusStart = 0.1;
  const radiusEnd = 0.46;
  const startAngle = -Math.PI / 2;
  const samples = 2400;

  const samplePoints: Array<{ x: number; y: number }> = [];
  const cumulative: number[] = [0];
  for (let index = 0; index <= samples; index += 1) {
    const t = index / samples;
    const radius = radiusStart + (radiusEnd - radiusStart) * t;
    const angle = startAngle + turns * Math.PI * 2 * t;
    samplePoints.push({ x: 0.5 + Math.cos(angle) * radius, y: 0.5 + Math.sin(angle) * radius });
    if (index > 0) {
      const previous = samplePoints[index - 1];
      const current = samplePoints[index];
      cumulative.push(cumulative[index - 1] + Math.hypot(current.x - previous.x, current.y - previous.y));
    }
  }

  const totalLength = cumulative[cumulative.length - 1];
  const raw: Array<{ x: number; y: number }> = [];
  for (let index = 0; index < count; index += 1) {
    const target = ((index + 0.5) / count) * totalLength;
    let low = 0;
    let high = cumulative.length - 1;
    while (low < high) {
      const middle = Math.floor((low + high) / 2);
      if (cumulative[middle] < target) low = middle + 1;
      else high = middle;
    }
    const point = samplePoints[low];
    raw.push({ x: point.x, y: point.y });
  }

  const guideStep = Math.max(1, Math.floor(samples / 150));
  const guides = samplePoints
    .filter((_, index) => index % guideStep === 0)
    .map((point) => ({ x: point.x, y: point.y }));

  return { points: withAdaptiveSize(raw, 0.105), guides };
}

export function getSchulteLayout(shape: SchulteShape, count: number): SchulteLayout {
  switch (shape) {
    case 'grid':
      return { shape, count, points: gridLayout(count) };
    case 'circle':
      return { shape, count, points: circleLayout(count) };
    case 'star':
      return { shape, count, points: starLayout(count) };
    case 'spiral':
    default: {
      const layout = spiralLayout(count);
      return { shape, count, points: layout.points, guides: layout.guides };
    }
  }
}
