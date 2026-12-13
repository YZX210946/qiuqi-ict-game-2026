import assert from 'node:assert/strict';
import test from 'node:test';

import { buildPlayerProfile } from '../src/lib/analysis/metrics.ts';
import type { CohortSummary } from '../src/lib/cohort/types.ts';
import {
  buildLocalReport,
  buildLocalRoundComment,
  buildReportMessages,
  buildRoundCommentMessages,
  parseReportContent,
  recentContextFor,
} from '../src/lib/analysis/report.ts';
import type { RoundRecord } from '../src/lib/rounds.ts';

const naming = {
  titleOf: (id: string) => (id === 'schulte' ? '舒尔特' : '颜色反应'),
  categoryOf: () => '专注',
  metricKindOf: (id: string) => (id === 'color-match' ? ('count' as const) : ('time' as const)),
  metricLabelOf: (id: string) => (id === 'color-match' ? '连对' : '用时'),
};

function round(overrides: Partial<RoundRecord>): RoundRecord {
  return {
    gameId: 'schulte',
    at: new Date(2026, 11, 1, 10, 0).getTime(),
    durationMs: 30_000,
    outcome: 'passed',
    ...overrides,
  };
}

const rounds: RoundRecord[] = [
  round({ at: new Date(2026, 11, 1, 10, 0).getTime(), durationMs: 30_000 }),
  round({ at: new Date(2026, 11, 1, 10, 5).getTime(), durationMs: 40_000 }),
  round({
    gameId: 'color-match',
    at: new Date(2026, 11, 1, 10, 10).getTime(),
    durationMs: 15_000,
    outcome: 'ended',
    score: 7,
    maxCombo: 7,
  }),
];

test('本地报告在没有 AI 时也有完整结构', () => {
  const profile = buildPlayerProfile(rounds, naming);
  const report = buildLocalReport(profile, 123);
  assert.equal(report.source, 'local');
  assert.equal(report.generatedAt, 123);
  assert.ok(report.headline.length > 0);
  assert.ok(report.highlights.length >= 1 && report.highlights.length <= 3);
  assert.ok(report.cautions.length >= 1 && report.cautions.length <= 2);
  assert.ok(report.suggestions.length >= 1 && report.suggestions.length <= 3);
  assert.ok(report.highlights.some((item) => item.includes('3 局')));
});

test('空数据时给出温和的起步提示', () => {
  const profile = buildPlayerProfile([], naming);
  const report = buildLocalReport(profile);
  assert.match(report.headline, /还没有/);
  assert.equal(report.cautions.length, 0);
  assert.ok(report.suggestions.length >= 1);
});

test('解析带代码块和前后废话的 JSON 报告', () => {
  const parsed = parseReportContent(
    [
      '好的，这是报告：',
      '```json',
      JSON.stringify({
        headline: '节奏很稳',
        highlights: ['累计 12 局', '舒尔特最快 32 秒'],
        cautions: ['数织通过率偏低'],
        suggestions: ['数织先玩 6×6'],
      }),
      '```',
    ].join('\n'),
  );
  assert.ok(parsed);
  assert.equal(parsed.headline, '节奏很稳');
  assert.deepEqual(parsed.highlights, ['累计 12 局', '舒尔特最快 32 秒']);
  assert.deepEqual(parsed.cautions, ['数织通过率偏低']);
  assert.deepEqual(parsed.suggestions, ['数织先玩 6×6']);
});

test('模型只返回普通文本时也能兜底解析', () => {
  const parsed = parseReportContent(
    ['你最近玩得很均衡。', '- 舒尔特最快 30 秒', '- 颜色反应连对 9 题'].join('\n'),
  );
  assert.ok(parsed);
  assert.equal(parsed.headline, '你最近玩得很均衡。');
  assert.equal(parsed.highlights.length, 2);
  assert.equal(parseReportContent('   '), null);
});

test('报告提示词包含关键数据字段', () => {
  const profile = buildPlayerProfile(rounds, naming);
  const messages = buildReportMessages(profile);
  assert.equal(messages.length, 2);
  assert.equal(messages[0].role, 'system');
  const prompt = messages[1].content;
  assert.match(prompt, /总场次/);
  assert.match(prompt, /游戏明细/);
  assert.match(prompt, /舒尔特/);
  assert.match(prompt, /JSON/);
});

test('即时点评区分通过、放弃与不同玩法', () => {
  const color = buildLocalRoundComment(
    round({ gameId: 'color-match', outcome: 'ended', score: 7 }),
    { title: '颜色反应', recentPlays: 4, recentPassRate: 0.5 },
  );
  assert.match(color, /7/);

  const abandoned = buildLocalRoundComment(
    round({ outcome: 'abandoned' }),
    { title: '舒尔特', recentPlays: 2, recentPassRate: null },
  );
  assert.match(abandoned, /没关系/);

  const passed = buildLocalRoundComment(
    round({ durationMs: 65_000 }),
    { title: '舒尔特', recentPlays: 2, recentPassRate: 1 },
  );
  assert.match(passed, /1 分 5 秒/);
});

test('即时点评的提示词包含本局与最近统计', () => {
  const messages = buildRoundCommentMessages(
    round({ gameId: 'whack-a-mole', outcome: 'passed', score: 9 }),
    { title: '打地鼠', recentPlays: 3, recentPassRate: 2 / 3 },
  );
  assert.equal(messages.length, 2);
  assert.match(messages[1].content, /打地鼠/);
  assert.match(messages[1].content, /9/);
});

test('最近统计只取指定玩法的最后若干局', () => {
  const list: RoundRecord[] = [
    round({ outcome: 'failed' }),
    round({ outcome: 'passed' }),
    round({ outcome: 'passed' }),
    round({ gameId: 'color-match', outcome: 'failed' }),
  ];
  const stats = recentContextFor(list, 'schulte', 3);
  assert.equal(stats.plays, 3);
  assert.equal(stats.passRate, 2 / 3);
  assert.equal(recentContextFor(list, 'unknown').plays, 0);
});

const cohort: CohortSummary = {
  players: 4,
  totalRounds: 18,
  comparisons: [
    {
      gameId: 'schulte',
      title: '舒尔特',
      metric: 'time',
      metricLabel: '用时',
      value: 32_000,
      percentile: 78,
      sample: 4,
      better: 'lower',
    },
  ],
  games: [
    {
      title: '舒尔特',
      spec: '25 数字 · 方形',
      players: 4,
      medianPassRate: 0.65,
      medianBestTimeMs: 42_000,
    },
  ],
};

test('有群体数据时提示词包含群体参考和样本量', () => {
  const profile = buildPlayerProfile(rounds, naming);
  const messages = buildReportMessages(profile, cohort);
  assert.match(messages[1].content, /群体参考/);
  assert.match(messages[1].content, /4 位/);
  assert.match(messages[1].content, /样本 4 人/);
  assert.match(messages[0].content, /样本少于 3 人/);
});

test('本地报告也会温和地引用群体对比', () => {
  const profile = buildPlayerProfile(rounds, naming);
  const report = buildLocalReport(profile, 123, 9, cohort);
  assert.ok(report.highlights.some((item) => item.includes('超过 78%')));
});

test('群体样本不足时不会硬写对比', () => {
  const profile = buildPlayerProfile(rounds, naming);
  const thin: CohortSummary = { ...cohort, players: 2 };
  const report = buildLocalReport(profile, 123, 9, thin);
  assert.equal(report.highlights.some((item) => item.includes('超过 78%')), false);
});

test('规格会被拆进提示词，禁止跨规格比较', () => {
  const profile = buildPlayerProfile(rounds, naming);
  const messages = buildReportMessages(profile, cohort);
  assert.match(messages[1].content, /规格明细/);
  assert.match(messages[1].content, /3×3|4×4|默认规格/);
  assert.match(messages[0].content, /不能把不同规格/);
});

test('联网资料会进入提示词，并要求按编号引用', () => {  const profile = buildPlayerProfile(rounds, naming);
  const messages = buildReportMessages(profile, cohort, [
    {
      title: 'Attention training and attention state training',
      source: 'Trends in Cognitive Sciences',
      year: 2009,
      authors: 'Tang YY, Posner MI',
      snippet: 'Attention training may improve attention-related behavior.',
      url: 'https://doi.org/10.1016/j.tics.2009.01.009',
    },
  ]);
  assert.match(messages[1].content, /权威资料/);
  assert.match(messages[1].content, /Trends in Cognitive Sciences/);
  assert.match(messages[1].content, /doi\.org/);
  assert.match(messages[0].content, /不得编造论文/);
  assert.match(messages[0].content, /\[编号\]/);
});
