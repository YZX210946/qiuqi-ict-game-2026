/**
 * AI 报告的提示词、结果解析与离线兜底。
 * 纯逻辑：不联网、不依赖 React，方便单测。
 */

import type { RoundRecord } from '../rounds';
import type { AnalysisReport, ChatMessage } from '../ai/types';
import type { CohortSummary } from '../cohort/types';
import type { ResearchReference } from '../research/types';
import type { GameStats, PlayerProfile, Trend } from './metrics';

export const REPORT_SYSTEM_PROMPT = [
  '你是「求其」小游戏集里的数据分析助手。',
  '这是一组极简解压小游戏，没有排行榜，设计上不鼓励内卷，所以分析要温和、具体、可执行。',
  '只根据给出的数据说话：不评判人格，不制造焦虑，不编造没有出现的数字。',
  '输出必须是严格的 JSON 对象，不要 Markdown 代码块，不要任何额外解释：',
  '{"headline":"一句话总评","highlights":["数据亮点"],"cautions":["值得注意"],"suggestions":["下一步建议"]}',
  '要求：全部使用简体中文；headline 不超过 32 个字；highlights 2–3 条；cautions 1–2 条；suggestions 2–3 条；每条不超过 45 个字。',
  'highlights 尽量引用具体数字；suggestions 要具体到玩法和规格，例如「数独先玩 4×4」。',
  '如果输入里有「群体参考」，可以温和地做横向对比，但必须说明样本量；样本少于 3 人时不要下结论；不做排名，也不要用「差」「菜」这类评价。',
  '如果输入里有「权威资料」，在 highlights 或 suggestions 中至少用一次 [编号] 引用，且只能引用这些资料；如果资料与结论无关，就不要硬引；不得编造论文、作者、年份或链接；资料和个人数据不一致时，要说明研究样本与个人情况的差异；不做医学诊断。',
  '同一玩法可能有多个规格（例如华容道 3×3 / 4×4 / 5×5，数独 4×4–8×8）：必须按规格分别分析，不能把不同规格的最快用时、通过率或得分混在一起比较；优先使用「规格明细」，建议里要写清具体规格。',
  '如果数据太少，就直接说明数据不足，不要硬编结论。',
].join('\n');

const TREND_LABEL: Record<Trend, string> = {
  up: '上升',
  down: '下滑',
  steady: '稳定',
  unknown: '数据不足',
};

export function formatSeconds(ms: number): string {
  const total = Math.max(0, Math.round(ms / 1000));
  if (total < 60) return `${total} 秒`;
  const minutes = Math.floor(total / 60);
  const seconds = total % 60;
  return seconds === 0 ? `${minutes} 分钟` : `${minutes} 分 ${seconds} 秒`;
}

export function formatTotalTime(ms: number): string {
  const minutes = Math.round(Math.max(0, ms) / 60_000);
  if (minutes < 1) return '不到 1 分钟';
  if (minutes < 60) return `${minutes} 分钟`;
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  return rest === 0 ? `${hours} 小时` : `${hours} 小时 ${rest} 分钟`;
}

function percent(rate: number | null): string | null {
  if (rate === null) return null;
  return `${Math.round(rate * 100)}%`;
}

function round1(value: number): number {
  return Math.round(value * 10) / 10;
}

/** 提供给模型的紧凑数据，键名直接用中文，减少模型误解。 */
export function profileToPromptData(
  profile: PlayerProfile,
  cohort?: CohortSummary | null,
  references?: readonly ResearchReference[] | null,
): Record<string, unknown> {
  const games = profile.games.map((game) => {
    const entry: Record<string, unknown> = {
      名称: game.title,
      类别: game.category,
      场次: game.plays,
      通过: game.passed,
      失败: game.failed,
      放弃: game.abandoned,
      通过率: percent(game.passRate),
      近期趋势: TREND_LABEL[game.trend],
      规格维度: game.specLabel,
    };
    entry.规格明细 = game.specs.slice(0, 6).map((spec) => {
      const detail: Record<string, unknown> = {
        规格: spec.spec,
        场次: spec.plays,
        通过: spec.passed,
        失败: spec.failed,
        放弃: spec.abandoned,
        通过率: percent(spec.passRate),
        趋势: TREND_LABEL[spec.trend],
      };
      if (spec.avgPassedMs !== null) detail.平均通关用时秒 = round1(spec.avgPassedMs / 1000);
      if (spec.bestTimeMs !== null) detail.最快用时秒 = round1(spec.bestTimeMs / 1000);
      if (spec.avgScore !== null && game.metricKind !== 'time') {
        detail[`平均${game.metricLabel}`] = round1(spec.avgScore);
      }
      if (spec.bestScore !== null && game.metricKind !== 'time') {
        detail[`最好${game.metricLabel}`] = round1(spec.bestScore);
      }
      if (spec.avgErrors !== null) detail.平均错误 = round1(spec.avgErrors);
      if (spec.avgCombo !== null) detail.平均连击 = round1(spec.avgCombo);
      if (spec.bestCombo !== null) detail.最好连击 = spec.bestCombo;
      return detail;
    });
    if (game.avgPassedMs !== null) {
      entry.全规格平均通关用时秒 = round1(game.avgPassedMs / 1000);
    }
    if (game.bestTimeMs !== null) entry.全规格最快用时秒 = round1(game.bestTimeMs / 1000);
    if (game.avgScore !== null && game.metricKind !== 'time') {
      entry[`全规格平均${game.metricLabel}`] = round1(game.avgScore);
    }
    if (game.bestScore !== null && game.metricKind !== 'time') {
      entry[`全规格最好${game.metricLabel}`] = round1(game.bestScore);
    }
    if (game.avgErrors !== null) entry.平均错误 = round1(game.avgErrors);
    if (game.avgCombo !== null) entry.平均连击 = round1(game.avgCombo);
    if (game.bestCombo !== null) entry.最好连击 = game.bestCombo;
    return entry;
  });

  const data: Record<string, unknown> = {
    总场次: profile.totalPlays,
    活跃天数: profile.activeDays,
    累计时长: formatTotalTime(profile.totalMs),
    总体通过率: percent(profile.overallPassRate),
    最长连续通过: profile.bestStreak,
    当前连续通过: profile.currentStreak,
    最常玩的游戏: profile.favorite?.title ?? null,
    相对强项: profile.strongest
      ? `${profile.strongest.title}（${percent(profile.strongest.passRate)}）`
      : null,
    相对弱项: profile.weakest
      ? `${profile.weakest.title}（${percent(profile.weakest.passRate)}）`
      : null,
    类别分布: profile.categories.map((item) => `${item.category} ${item.plays} 局`),
    游戏明细: games,
  };

  if (cohort && cohort.players >= 3) {
    data.群体参考 = {
      参与玩家: cohort.players,
      共享局数: cohort.totalRounds,
      说明: '这些是玩家主动参与匿名共享后的汇总，不代表全体用户。',
      你的位置: cohort.comparisons.map(
        (item) =>
          `${item.title}${item.spec ? ` · ${item.spec}` : ''}：超过 ${item.percentile}% 的其他玩家（样本 ${item.sample} 人）`,
      ),
      各玩法中位数: cohort.games.map((game) => ({
        名称: `${game.title}${game.spec ? ` · ${game.spec}` : ''}`,
        玩家数: game.players,
        通过率中位数: percent(game.medianPassRate),
        最快用时中位数秒:
          game.medianBestTimeMs === null ? null : round1(game.medianBestTimeMs / 1000),
      })),
    };
  }

  if (references && references.length > 0) {
    data.权威资料 = references.slice(0, 6).map((reference, index) => ({
      编号: index + 1,
      标题: reference.title,
      来源: reference.source,
      年份: reference.year,
      摘要: reference.snippet,
      链接: reference.url,
    }));
  }

  return data;
}

export function buildReportMessages(
  profile: PlayerProfile,
  cohort?: CohortSummary | null,
  references?: readonly ResearchReference[] | null,
): ChatMessage[] {
  const summary = JSON.stringify(profileToPromptData(profile, cohort, references), null, 0);
  return [
    { role: 'system', content: REPORT_SYSTEM_PROMPT },
    {
      role: 'user',
      content: [
        '这是玩家在本机积累的游戏记录（只包含已玩过的游戏）：',
        summary,
        '',
        cohort && cohort.players >= 3
          ? `群体参考来自 ${cohort.players} 位主动参与匿名共享的玩家，只用于温和对比，不代表全体用户。`
          : '目前没有足够的群体参考数据，请不要编造横向对比。',
        references && references.length > 0
          ? '「权威资料」是通过 Europe PMC / Crossref 联网检索得到的论文摘要，引用时请用 [编号] 标注，并且只引用这些资料。'
          : '本次没有联网检索到可引用的外部资料，请不要编造文献或链接。',
        '请按约定的 JSON 结构输出分析报告。',
      ].join('\n'),
    },
  ];
}

function cleanText(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const text = value.replace(/\s+/g, ' ').trim();
  return text ? text : null;
}

function textList(value: unknown, limit: number): string[] {
  if (!Array.isArray(value)) return [];
  const items: string[] = [];
  for (const item of value) {
    const text = cleanText(item);
    if (!text) continue;
    items.push(text.slice(0, 90));
    if (items.length >= limit) break;
  }
  return items;
}

/** 从模型输出里解析报告，容忍代码块、前后废话和轻微格式问题。 */
export function parseReportContent(
  content: string,
): Pick<AnalysisReport, 'headline' | 'highlights' | 'cautions' | 'suggestions'> | null {
  const raw = (content ?? '').replace(/```(?:json)?/gi, '').trim();
  if (!raw) return null;

  const start = raw.indexOf('{');
  const end = raw.lastIndexOf('}');
  if (start >= 0 && end > start) {
    try {
      const parsed = JSON.parse(raw.slice(start, end + 1)) as Record<string, unknown>;
      const headline = cleanText(parsed.headline);
      if (headline) {
        return {
          headline: headline.slice(0, 80),
          highlights: textList(parsed.highlights, 4),
          cautions: textList(parsed.cautions, 3),
          suggestions: textList(parsed.suggestions, 4),
        };
      }
    } catch {
      // 落到下面的逐行解析。
    }
  }

  // 模型没按 JSON 输出时，尽量把文字内容用起来，而不是整段丢掉。
  const lines = raw
    .split(/\r?\n/)
    .map((line) =>
      line
        .replace(/^[\s>#*\-•\d.、]+/, '')
        .replace(/\*\*/g, '')
        .trim(),
    )
    .filter(Boolean);
  if (lines.length === 0) return null;
  return {
    headline: lines[0].slice(0, 80),
    highlights: lines.slice(1, 4).map((line) => line.slice(0, 90)),
    cautions: [],
    suggestions: [],
  };
}

function bestTimeHighlight(profile: PlayerProfile): string | null {
  const timed = profile.games
    .filter((game) => game.metricKind === 'time')
    .flatMap((game) =>
      game.specs
        .filter((spec) => spec.bestTimeMs !== null)
        .map((spec) => ({ game, spec })),
    )
    .sort((a, b) => (a.spec.bestTimeMs ?? 0) - (b.spec.bestTimeMs ?? 0));
  const fastest = timed[0];
  if (!fastest || fastest.spec.bestTimeMs === null) return null;
  return `${fastest.game.title}（${fastest.spec.spec}）最快 ${formatSeconds(fastest.spec.bestTimeMs)}。`;
}

/** 不联网也能给出的报告，保证任何环境下都有内容可看。 */
export function buildLocalReport(
  profile: PlayerProfile,
  now: number = Date.now(),
  totalGameCount: number = profile.games.length,
  cohort?: CohortSummary | null,
): AnalysisReport {
  const highlights: string[] = [];
  const cautions: string[] = [];
  const suggestions: string[] = [];

  if (profile.totalPlays === 0) {
    return {
      headline: '还没有记录，先随便玩一局吧。',
      highlights: ['玩过之后，这里会出现你的数据画像。'],
      cautions: [],
      suggestions: ['从首页「选择游戏」里挑一个感兴趣的。', '每一种玩法都只需要几分钟。'],
      source: 'local',
      generatedAt: now,
    };
  }

  const favorite = profile.favorite;
  const overall = percent(profile.overallPassRate);
  const headline =
    profile.totalPlays < 3
      ? `已经玩过 ${profile.totalPlays} 局，再多几局数据会更清楚。`
      : favorite
        ? `${favorite.title}玩得最多，${overall ? `整体通过率 ${overall}` : `累计 ${profile.totalPlays} 局`}。`
        : `已经攒下 ${profile.totalPlays} 局记录。`;

  highlights.push(
    `累计 ${profile.totalPlays} 局、${profile.activeDays} 天，共 ${formatTotalTime(profile.totalMs)}。`,
  );
  if (cohort && cohort.players >= 3 && cohort.comparisons.length > 0) {
    const best = [...cohort.comparisons].sort((a, b) => b.percentile - a.percentile)[0];
    if (best.percentile >= 65) {
      highlights.splice(
        1,
        0,
        `在 ${best.sample} 位其他玩家里，你的${best.title}${best.metricLabel}超过 ${best.percentile}% 的人。`,
      );
    }
  }
  if (favorite) {
    const rate = percent(favorite.passRate);
    highlights.push(
      `最常玩${favorite.title}：${favorite.plays} 局${rate ? `，通过率 ${rate}` : ''}。`,
    );
  }
  if (profile.bestStreak >= 2) {
    highlights.push(`最长连续通过 ${profile.bestStreak} 局。`);
  }
  const fastest = bestTimeHighlight(profile);
  if (fastest) highlights.push(fastest);
  if (profile.strongest && (profile.strongest.passRate ?? 0) >= 0.6) {
    const rate = percent(profile.strongest.passRate);
    if (rate && profile.strongest.gameId !== favorite?.gameId) {
      highlights.push(`${profile.strongest.title}通过率 ${rate}，是目前最稳的一项。`);
    }
  }
  highlights.push(
    `玩过 ${profile.games.length} 个玩法，覆盖 ${profile.categories.length} 类。`,
  );

  const abandoned = profile.games.reduce((sum, game) => sum + game.abandoned, 0);
  if (abandoned > 0 && abandoned / profile.totalPlays >= 0.25) {
    cautions.push(`有 ${abandoned} 局中途放弃，卡住时可以先换小规格。`);
  }
  if (profile.weakest && (profile.weakest.passRate ?? 1) < 0.55) {
    const rate = percent(profile.weakest.passRate);
    if (rate) cautions.push(`${profile.weakest.title}通过率 ${rate}，这一项还可以再练练。`);
  }
  const declining = profile.games.find((game) => game.trend === 'down' && game.plays >= 6);
  if (declining) cautions.push(`${declining.title}最近 5 局比之前更吃力。`);
  if (cohort && cohort.players >= 3 && cohort.comparisons.length > 0) {
    const lowest = [...cohort.comparisons].sort((a, b) => a.percentile - b.percentile)[0];
    if (lowest.percentile <= 35) {
      const worse = 100 - lowest.percentile;
      cautions.unshift(
        lowest.metric === 'time'
          ? `你的${lowest.title}比约 ${worse}% 的玩家慢，可以先把规格调小。`
          : `你的${lowest.title}${lowest.metricLabel}低于约 ${worse}% 的玩家，可以先把规格调小。`,
      );
    }
  }
  if (cautions.length === 0) {
    cautions.push('暂时没有明显短板，保持现在的节奏就好。');
  }

  if (profile.weakest && (profile.weakest.passRate ?? 1) < 0.55) {
    suggestions.push(`下次把${profile.weakest.title}的规格调小一档，先找回节奏。`);
  }
  const withErrors = profile.games
    .filter((game) => game.avgErrors !== null && game.avgErrors >= 2 && game.plays >= 2)
    .sort((a, b) => (b.avgErrors ?? 0) - (a.avgErrors ?? 0))[0];
  if (withErrors) {
    suggestions.push(`${withErrors.title}可以放慢一点，先保证正确率。`);
  }
  if (favorite && favorite.plays / profile.totalPlays >= 0.6 && profile.games.length >= 2) {
    suggestions.push('也试试没玩过的玩法，给注意力换个口味。');
  }
  const unplayed = Math.max(0, totalGameCount - profile.games.length);
  if (unplayed > 0) {
    suggestions.push(`还有 ${unplayed} 个玩法没试过，可以随便点一个。`);
  }
  if (suggestions.length === 0) {
    suggestions.push('每次玩 10 分钟就够，不用追更长的连对。');
  }

  return {
    headline: headline.slice(0, 80),
    highlights: highlights.slice(0, 3),
    cautions: cautions.slice(0, 2),
    suggestions: suggestions.slice(0, 3),
    source: 'local',
    generatedAt: now,
  };
}

export interface RoundCommentContext {
  title: string;
  /** 该玩法最近（含本局）已经记录的局数。 */
  recentPlays: number;
  recentPassRate: number | null;
}

const OUTCOME_LABEL: Record<RoundRecord['outcome'], string> = {
  passed: '通过',
  failed: '未通过',
  abandoned: '中途放弃',
  ended: '结束',
};

export function buildRoundCommentMessages(
  record: RoundRecord,
  context: RoundCommentContext,
): ChatMessage[] {
  const rate = percent(context.recentPassRate);
  return [
    {
      role: 'system',
      content: [
        '你是小游戏「求其」里的陪玩助手。',
        '根据刚结束的一局，给出一句温和、具体的点评。',
        '不超过 40 个汉字，只输出这一句话：不评判人格、不制造焦虑、不用表情、不用引号、不要解释。',
      ].join('\n'),
    },
    {
      role: 'user',
      content: JSON.stringify({
        游戏: context.title,
        结果: OUTCOME_LABEL[record.outcome],
        用时秒: round1(record.durationMs / 1000),
        成绩: record.score ?? null,
        错误次数: record.errors ?? null,
        最大连击: record.maxCombo ?? null,
        规格: record.spec ?? null,
        这个游戏最近局数: context.recentPlays,
        最近通过率: rate,
      }),
    },
  ];
}

/** 不联网时的即时点评。 */
export function buildLocalRoundComment(
  record: RoundRecord,
  context: RoundCommentContext,
): string {
  const score = record.score;
  const seconds = formatSeconds(record.durationMs);

  if (record.outcome === 'abandoned') {
    return `中途停下也没关系，想玩${context.title}时再回来。`;
  }

  switch (record.gameId) {
    case 'color-match':
      if (score && score > 0) {
        return `连对 ${score} 题，注意力保持得不错。`;
      }
      return '这一轮刚起步就结束，再来一次会更好。';
    case 'whack-a-mole': {
      const caught = score ?? 0;
      return caught >= 5
        ? `30 秒抓到 ${caught} 只，手感在线。`
        : `30 秒抓到 ${caught} 只，下次盯紧洞口。`;
    }
    case 'attention-ball':
      return record.outcome === 'passed'
        ? '找到 A 了，20 秒没有跟丢。'
        : '这局跟丢了，下次盯住颜色变化。';
    case 'key-path':
      return record.outcome === 'passed'
        ? '钥匙都集齐了，路线记得很清楚。'
        : '差一点，先记钥匙的位置再看炸弹。';
    case 'value-path':
      return record.outcome === 'passed'
        ? `收益 ${score ?? 0}，算得挺稳。`
        : '差一点达标，先走一步看一步。';
    default:
      break;
  }

  if (record.outcome === 'passed') {
    return `${context.title}用时 ${seconds}，完成得不错。`;
  }
  return `${context.title}这局没走到最后，放慢一点再来。`;
}

export interface RoundContextStats {
  plays: number;
  passRate: number | null;
}

/** 从已有记录里取某个玩法最近的统计，用于点评里的对比。 */
export function recentContextFor(
  rounds: readonly RoundRecord[],
  gameId: string,
  window = 6,
): RoundContextStats {
  const recent = rounds.filter((round) => round.gameId === gameId).slice(-window);
  const passed = recent.filter((round) => round.outcome === 'passed').length;
  const failed = recent.filter((round) => round.outcome === 'failed').length;
  return {
    plays: recent.length,
    passRate: passed + failed === 0 ? null : passed / (passed + failed),
  };
}

export function gameStatsLine(game: GameStats): string {
  const rate = percent(game.passRate);
  return `${game.title} ${game.plays} 局${rate ? ` · 通过率 ${rate}` : ''}`;
}
