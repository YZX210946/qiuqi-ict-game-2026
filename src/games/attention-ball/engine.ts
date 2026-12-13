export const BALL_COUNT = 10;
export const BALL_MAX_MIN = 10;
export const BALL_MAX_MAX = 24;
export const BALL_MAX_OPTIONS = Array.from(
  { length: BALL_MAX_MAX - BALL_MAX_MIN + 1 },
  (_, index) => BALL_MAX_MIN + index,
);
export const DEFAULT_MAX_BALLS = 20;
export const ROUND_MS = 20_000;

export const READY_TARGET_COLOR = '#E08A72';
export const READY_OTHER_COLOR = '#8FAEC6';

/** 根据本局小球数量与胜负返回结算提示。 */
export function attentionResultMessage(count: number, passed: boolean): string {
  if (count <= 16) {
    return passed ? '找对了，有点实力。' : '还得练。';
  }
  if (count <= 21) {
    return passed ? '没错，厉害。' : '确实有点难。';
  }
  return passed ? '这都行，高手啊。' : '已经很厉害了。';
}

export const BALL_COLORS: readonly string[] = [
  '#E08A72',
  '#8FAEC6',
  '#7D9B87',
  '#E7C369',
  '#A982F5',
  '#FFA23F',
  '#D98FA0',
  '#6FB7B0',
  '#B8C46A',
  '#D68A5A',
];

export interface Ball {
  id: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  color: string;
  isTarget: boolean;
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

/** 生成静止小球，其中恰好一颗颜色不同，位置尽量互不重叠。 */
export function createBalls(
  boxSize: number,
  random: () => number = Math.random,
  count: number = BALL_COUNT,
): Ball[] {
  const targetIndex = Math.floor(random() * count);
  const balls: Ball[] = [];

  for (let index = 0; index < count; index += 1) {
    const radius = 13 + random() * 9;
    let x = radius + random() * (boxSize - radius * 2);
    let y = radius + random() * (boxSize - radius * 2);

    for (let attempt = 0; attempt < 80; attempt += 1) {
      const overlaps = balls.some((other) => {
        const dx = other.x - x;
        const dy = other.y - y;
        const minDistance = other.r + radius + 4;
        return dx * dx + dy * dy < minDistance * minDistance;
      });
      if (!overlaps) break;
      x = radius + random() * (boxSize - radius * 2);
      y = radius + random() * (boxSize - radius * 2);
    }

    balls.push({
      id: index,
      x,
      y,
      vx: 0,
      vy: 0,
      r: radius,
      color: index === targetIndex ? READY_TARGET_COLOR : READY_OTHER_COLOR,
      isTarget: index === targetIndex,
    });
  }

  return balls;
}

/** 在方框的空白处新增一颗不重叠的小球；空间不足时返回 null。 */
export function spawnBall(
  balls: readonly Ball[],
  boxSize: number,
  id: number,
  random: () => number = Math.random,
): Ball | null {
  const radius = 11 + random() * 7;
  for (let attempt = 0; attempt < 160; attempt += 1) {
    const x = radius + random() * (boxSize - radius * 2);
    const y = radius + random() * (boxSize - radius * 2);
    const overlaps = balls.some((other) => {
      const dx = other.x - x;
      const dy = other.y - y;
      const minDistance = other.r + radius + 6;
      return dx * dx + dy * dy < minDistance * minDistance;
    });
    if (overlaps) continue;
    return {
      id,
      x,
      y,
      vx: 0,
      vy: 0,
      r: radius,
      color: BALL_COLORS[Math.floor(random() * BALL_COLORS.length)],
      isTarget: false,
    };
  }
  return null;
}

/** 开始移动时给每颗球一个随机方向与速度。 */
export function withRandomVelocity(
  balls: readonly Ball[],
  random: () => number = Math.random,
): Ball[] {
  return balls.map((ball) => {
    const angle = random() * Math.PI * 2;
    const speed = 85 + random() * 70;
    return {
      ...ball,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
    };
  });
}

/** 推进一帧：运动方向会持续轻微变化，碰到边界才反弹。 */
export function stepBalls(
  balls: readonly Ball[],
  dtSeconds: number,
  boxSize: number,
  random: () => number = Math.random,
): Ball[] {
  const moved = balls.map((ball) => {
    let vx = ball.vx;
    let vy = ball.vy;
    const speed = Math.hypot(vx, vy);
    if (speed > 0 && random() < 0.32) {
      const angle = Math.atan2(vy, vx) + (random() - 0.5) * 1.15;
      vx = Math.cos(angle) * speed;
      vy = Math.sin(angle) * speed;
    }

    let x = ball.x + vx * dtSeconds;
    let y = ball.y + vy * dtSeconds;

    if (x - ball.r < 0) {
      x = ball.r;
      vx = Math.abs(vx);
    } else if (x + ball.r > boxSize) {
      x = boxSize - ball.r;
      vx = -Math.abs(vx);
    }
    if (y - ball.r < 0) {
      y = ball.r;
      vy = Math.abs(vy);
    } else if (y + ball.r > boxSize) {
      y = boxSize - ball.r;
      vy = -Math.abs(vy);
    }

    return {
      ...ball,
      x: clamp(x, ball.r, boxSize - ball.r),
      y: clamp(y, ball.r, boxSize - ball.r),
      vx,
      vy,
    };
  });
  return separateSameColor(moved, boxSize);
}

/** 同色小球不能相互重叠；不同颜色允许交叠。 */
export function separateSameColor(
  balls: readonly Ball[],
  boxSize: number,
  gap = 1.5,
): Ball[] {
  const result = balls.map((ball) => ({ ...ball }));
  for (let pass = 0; pass < 8; pass += 1) {
    let moved = false;
    for (let i = 0; i < result.length; i += 1) {
      for (let j = i + 1; j < result.length; j += 1) {
        const first = result[i];
        const second = result[j];
        if (first.color !== second.color) continue;
        let dx = second.x - first.x;
        let dy = second.y - first.y;
        let distance = Math.hypot(dx, dy);
        const minDistance = first.r + second.r + gap;
        if (distance >= minDistance) continue;

        moved = true;
        if (distance < 0.001) {
          const angle = (i * 29 + j * 17) * 0.17;
          dx = Math.cos(angle);
          dy = Math.sin(angle);
          distance = 1;
        }
        const nx = dx / distance;
        const ny = dy / distance;
        const push = (minDistance - distance) / 2 + 0.05;
        first.x -= nx * push;
        first.y -= ny * push;
        second.x += nx * push;
        second.y += ny * push;
      }
    }
    for (const ball of result) {
      ball.x = clamp(ball.x, ball.r, boxSize - ball.r);
      ball.y = clamp(ball.y, ball.r, boxSize - ball.r);
    }
    if (!moved) break;
  }
  return result;
}

/** 渲染顺序：目标球永远最后绘制，其余球按半径大的在下、小的在上。 */
export function ballsForRender(balls: readonly Ball[]): Ball[] {
  return [...balls].sort((first, second) => {
    if (first.isTarget !== second.isTarget) return first.isTarget ? 1 : -1;
    return second.r - first.r;
  });
}

/** 途中随机只改变颜色或大小中的一项，位置和身份保持不变。 */
export function changeAppearance(
  balls: readonly Ball[],
  boxSize: number,
  random: () => number = Math.random,
): Ball[] {
  const changed = balls.map((ball) => {
    if (random() < 0.5) {
      // 这一轮只换颜色，半径保持不动。
      let color = ball.color;
      while (color === ball.color) {
        color = BALL_COLORS[Math.floor(random() * BALL_COLORS.length)];
      }
      return { ...ball, color };
    }
    // 这一轮只换大小，颜色保持不动。
    const radius = 11 + random() * 12;
    return {
      ...ball,
      r: radius,
      x: clamp(ball.x, radius, boxSize - radius),
      y: clamp(ball.y, radius, boxSize - radius),
    };
  });
  return separateSameColor(changed, boxSize);
}

/**
 * 冻结时把重叠的小球轻轻推开，保证最后选择界面中任意两个圆都不相交。
 * 判定基于每颗球自己的半径，并额外留出安全间距。
 */
export function separateBalls(
  balls: readonly Ball[],
  boxSize: number,
  gap = 6,
): Ball[] {
  const result = balls.map((ball) => ({ ...ball }));

  for (let pass = 0; pass < 240; pass += 1) {
    let moved = false;

    for (let i = 0; i < result.length; i += 1) {
      for (let j = i + 1; j < result.length; j += 1) {
        const first = result[i];
        const second = result[j];
        let dx = second.x - first.x;
        let dy = second.y - first.y;
        let distance = Math.hypot(dx, dy);
        const minDistance = first.r + second.r + gap;
        if (distance >= minDistance) continue;

        moved = true;
        if (distance < 0.001) {
          const angle = (i * 37 + j * 17) * 0.13;
          dx = Math.cos(angle);
          dy = Math.sin(angle);
          distance = 1;
        }
        const nx = dx / distance;
        const ny = dy / distance;
        const push = (minDistance - distance) / 2 + 0.05;
        first.x -= nx * push;
        first.y -= ny * push;
        second.x += nx * push;
        second.y += ny * push;
      }
    }

    for (const ball of result) {
      ball.x = clamp(ball.x, ball.r, boxSize - ball.r);
      ball.y = clamp(ball.y, ball.r, boxSize - ball.r);
    }

    if (!moved) break;
  }

  // 极端拥挤时，用 5×2 的安全网格兜底，保证绝对不会重叠。
  if (hasOverlap(result, gap)) {
    const columns = 5;
    const rows = Math.ceil(result.length / columns);
    const cellWidth = boxSize / columns;
    const cellHeight = boxSize / rows;
    return result.map((ball, index) => ({
      ...ball,
      x: (index % columns + 0.5) * cellWidth,
      y: (Math.floor(index / columns) + 0.5) * cellHeight,
    }));
  }

  return result;
}

function hasOverlap(balls: readonly Ball[], gap: number): boolean {
  for (let i = 0; i < balls.length; i += 1) {
    for (let j = i + 1; j < balls.length; j += 1) {
      const first = balls[i];
      const second = balls[j];
      const distance = Math.hypot(second.x - first.x, second.y - first.y);
      if (distance < first.r + second.r + gap - 0.1) return true;
    }
  }
  return false;
}
