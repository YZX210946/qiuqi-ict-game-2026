import assert from 'node:assert/strict';
import test from 'node:test';

import {
  getSchulteLayout,
  pickSchulteRound,
  SCHULTE_COUNTS,
  SHAPE_LABELS,
  SHAPES,
} from '../src/games/schulte/layouts.ts';

function seeded(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let value = state;
    value = Math.imul(value ^ (value >>> 15), value | 1);
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };
}

test('四种轮廓都支持 25、36、49、64 个数字', () => {
  for (const shape of SHAPES) {
    for (const count of SCHULTE_COUNTS) {
      const layout = getSchulteLayout(shape, count);
      assert.equal(layout.points.length, count, `${shape} ${count}`);
      for (const point of layout.points) {
        assert.ok(point.x >= 0 && point.x <= 1, `${shape} ${count} x=${point.x}`);
        assert.ok(point.y >= 0 && point.y <= 1, `${shape} ${count} y=${point.y}`);
        assert.ok(point.size > 0 && point.size < 0.2, `${shape} ${count} size`);
      }
    }
  }
});

test('数字数量固定为 25、36、49、64', () => {
  assert.deepEqual([...SCHULTE_COUNTS], [25, 36, 49, 64]);
});

test('方格布局使用完全平方数', () => {
  for (const count of SCHULTE_COUNTS) {
    const side = Math.sqrt(count);
    assert.equal(side, Math.round(side));
  }
});

test('同一局里的数字按钮不会重叠，且尽可能放大', () => {
  for (const shape of SHAPES) {
    for (const count of SCHULTE_COUNTS) {
      const { points } = getSchulteLayout(shape, count);
      let minimum = Number.POSITIVE_INFINITY;
      for (let first = 0; first < points.length; first += 1) {
        for (let second = first + 1; second < points.length; second += 1) {
          minimum = Math.min(
            minimum,
            Math.hypot(points[first].x - points[second].x, points[first].y - points[second].y),
          );
        }
      }
      assert.ok(
        minimum >= points[0].size * 1.08,
        `${shape} ${count}: min ${minimum.toFixed(3)}, size ${points[0].size.toFixed(3)}`,
      );
    }
  }
});

test('特殊形状的数字比之前更紧凑、按钮更大', () => {
  for (const shape of SHAPES) {
    for (const count of SCHULTE_COUNTS) {
      const { points } = getSchulteLayout(shape, count);
      const maxX = Math.max(...points.map((point) => point.x));
      const minX = Math.min(...points.map((point) => point.x));
      const maxY = Math.max(...points.map((point) => point.y));
      const minY = Math.min(...points.map((point) => point.y));
      assert.ok(maxX - minX <= 1 && maxY - minY <= 1);
      assert.ok(points[0].size >= 0.045, `${shape} ${count} 按钮太小`);
    }
  }
});

test('螺旋布局带有一圈辅助点', () => {
  const layout = getSchulteLayout('spiral', 25);
  assert.ok((layout.guides?.length ?? 0) > 50);
});

test('随机抽取的轮次符合轮廓和数量范围', () => {
  const random = seeded(42);
  for (let index = 0; index < 80; index += 1) {
    const round = pickSchulteRound(random);
    assert.ok(SHAPES.includes(round.shape));
    assert.ok(SCHULTE_COUNTS.includes(round.count as (typeof SCHULTE_COUNTS)[number]));
  }

  const starRound = pickSchulteRound(seeded(1), 'star');
  assert.equal(starRound.shape, 'star');
  assert.ok(SCHULTE_COUNTS.includes(starRound.count as (typeof SCHULTE_COUNTS)[number]));
});

test('所有轮廓都有中文名称', () => {
  for (const shape of SHAPES) {
    assert.ok(SHAPE_LABELS[shape].length > 0);
  }
});
