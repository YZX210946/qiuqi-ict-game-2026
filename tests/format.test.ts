import assert from 'node:assert/strict';
import test from 'node:test';

import { formatDuration, greetingFor } from '../src/lib/format.ts';

test('计时格式为 mm:ss', () => {
  assert.equal(formatDuration(0), '00:00');
  assert.equal(formatDuration(999), '00:00');
  assert.equal(formatDuration(1000), '00:01');
  assert.equal(formatDuration(65_000), '01:05');
  assert.equal(formatDuration(3_600_000), '60:00');
  assert.equal(formatDuration(-50), '00:00');
});

test('问候语随时间变化', () => {
  assert.equal(greetingFor(new Date(2026, 0, 1, 3, 0)), '夜深了');
  assert.equal(greetingFor(new Date(2026, 0, 1, 8, 0)), '早上好');
  assert.equal(greetingFor(new Date(2026, 0, 1, 12, 0)), '中午好');
  assert.equal(greetingFor(new Date(2026, 0, 1, 16, 0)), '下午好');
  assert.equal(greetingFor(new Date(2026, 0, 1, 21, 0)), '晚上好');
});
