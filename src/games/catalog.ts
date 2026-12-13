import type { GameGlyph } from './types';

/**
 * 所有小游戏的静态资料（不含 React 页面组件）。
 *
 * 数据分析等纯逻辑只依赖这里，避免把 React Native 组件带进 Node 单测。
 * 页面组件的映射在 games/index.ts。
 */

/** 这个玩法的主要成绩怎么理解。 */
export type GameMetricKind = 'time' | 'count' | 'score';

export interface GameCatalogEntry {
  id: string;
  title: string;
  tagline: string;
  category: string;
  tint: string;
  accent: string;
  glyph: GameGlyph;
  /** time = 越快越好；count / score = 越大越好。 */
  metricKind: GameMetricKind;
  /** 主要成绩在报告里的称呼，例如「连对」「用时」。 */
  metricLabel: string;
}

export const GAME_CATALOG: GameCatalogEntry[] = [
  {
    id: 'color-match',
    title: '颜色反应',
    tagline: '无限题，看字选色',
    category: '反应',
    tint: '#FAE8E0',
    accent: '#E08A72',
    glyph: 'color',
    metricKind: 'count',
    metricLabel: '连对',
  },
  {
    id: 'sliding-puzzle',
    title: '华容道拼图',
    tagline: '3×3 到 5×5，数字或照片拼图',
    category: '逻辑',
    tint: '#E9F0E6',
    accent: '#7D9B87',
    glyph: 'puzzle',
    metricKind: 'time',
    metricLabel: '用时',
  },
  {
    id: 'schulte',
    title: '舒尔特',
    tagline: '按顺序找数字，练练注意力',
    category: '专注',
    tint: '#E8F0F4',
    accent: '#8FAEC6',
    glyph: 'schulte',
    metricKind: 'time',
    metricLabel: '用时',
  },
  {
    id: 'sudoku',
    title: '数独',
    tagline: '4 × 4 到 8 × 8，只填行与列',
    category: '逻辑',
    tint: '#F8F0DC',
    accent: '#D9A441',
    glyph: 'sudoku',
    metricKind: 'time',
    metricLabel: '用时',
  },
  {
    id: 'nonogram',
    title: '数织',
    tagline: '6–10 格宽高自定，按线索涂格',
    category: '逻辑',
    tint: '#F1ECE3',
    accent: '#A58C6F',
    glyph: 'nonogram',
    metricKind: 'time',
    metricLabel: '用时',
  },
  {
    id: 'whack-a-mole',
    title: '打地鼠',
    tagline: '30 秒，抓住弹出来的地鼠',
    category: '反应',
    tint: '#F3E7D8',
    accent: '#A97D5B',
    glyph: 'mole',
    metricKind: 'count',
    metricLabel: '抓到',
  },
  {
    id: 'attention-ball',
    title: '小球追踪',
    tagline: '盯住颜色不同的小球，跟它 20 秒',
    category: '专注',
    tint: '#E7EEF3',
    accent: '#8FAEC6',
    glyph: 'ball',
    metricKind: 'count',
    metricLabel: '小球',
  },
  {
    id: 'key-path',
    title: '寻钥之路',
    tagline: '5 秒记住钥匙，连一条安全路径',
    category: '记忆',
    tint: '#F5EBD8',
    accent: '#C9A45B',
    glyph: 'key',
    metricKind: 'count',
    metricLabel: '钥匙',
  },
  {
    id: 'value-path',
    title: '得失之间',
    tagline: '在正负格子间，走出最高收益',
    category: '计算',
    tint: '#F0E6D2',
    accent: '#C9A45B',
    glyph: 'value',
    metricKind: 'score',
    metricLabel: '收益',
  },
];

const CATALOG_BY_ID = new Map(GAME_CATALOG.map((entry) => [entry.id, entry]));

export function gameCatalogEntry(id: string): GameCatalogEntry | undefined {
  return CATALOG_BY_ID.get(id);
}

export function gameTitle(id: string): string {
  return CATALOG_BY_ID.get(id)?.title ?? id;
}

export function gameCategory(id: string): string {
  return CATALOG_BY_ID.get(id)?.category ?? '其他';
}

/** 报告里统一使用的中文称呼。 */
export function gameMetricKind(id: string): GameMetricKind {
  return CATALOG_BY_ID.get(id)?.metricKind ?? 'count';
}

export function gameMetricLabel(id: string): string {
  return CATALOG_BY_ID.get(id)?.metricLabel ?? '成绩';
}

const SPEC_LABELS: Record<string, string> = {
  'color-match': '题目节奏',
  'sliding-puzzle': '棋盘 · 模式',
  schulte: '数字量 · 形状',
  sudoku: '盘面',
  nonogram: '网格',
  'whack-a-mole': '时长 · 洞数',
  'attention-ball': '小球数',
  'key-path': '地图 · 钥匙',
  'value-path': '盘面',
};

/** 规格维度的中文称呼，例如「盘面」「棋盘 · 模式」。 */
export function gameSpecLabel(id: string): string {
  return SPEC_LABELS[id] ?? '规格';
}
