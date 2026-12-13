/** 跨玩家匿名汇总的数据结构。不包含昵称、账号或设备标识。 */

import type { RoundOutcome } from '../rounds';

export interface CohortSpecSnapshot {
  spec: string;
  plays: number;
  passed: number;
  failed: number;
  abandoned: number;
  ended: number;
  bestTimeMs: number | null;
  avgPassedMs: number | null;
  bestScore: number | null;
}

export interface CohortGameSnapshot {
  gameId: string;
  plays: number;
  passed: number;
  failed: number;
  abandoned: number;
  ended: number;
  bestTimeMs: number | null;
  avgPassedMs: number | null;
  avgErrors: number | null;
  bestScore: number | null;
  /** 新客户端按规格拆分；旧快照没有这一项。 */
  specs?: CohortSpecSnapshot[];
}

export interface CohortRecentRound {
  gameId: string;
  at: number;
  durationMs: number;
  outcome: RoundOutcome;
  spec?: string;
  score?: number;
  errors?: number;
}

/** 每台设备每上传一次就覆盖自己的这一份。 */
export interface CohortSnapshot {
  v: 1;
  updatedAt: number;
  totalPlays: number;
  totalMs: number;
  activeDays: number;
  overallPassRate: number | null;
  bestStreak: number;
  games: CohortGameSnapshot[];
  /** 只保留最近若干局，控制单条数据大小。 */
  recent: CohortRecentRound[];
}

export interface CohortPlayer {
  /** 服务端的匿名记录 id，仅用于聚合时排除自己，不会发给 AI。 */
  id: string;
  /** 是否是当前浏览器自己的那条。 */
  mine: boolean;
  snapshot: CohortSnapshot;
}

export interface CohortGameStats {
  gameId: string;
  title: string;
  /** 具体规格；旧快照没有拆分时为 null。 */
  spec: string | null;
  players: number;
  plays: number;
  /** 每位玩家一个通过率，用于中位数和百分位。 */
  passRates: number[];
  bestTimes: number[];
  scores: number[];
  medianPassRate: number | null;
  medianBestTimeMs: number | null;
  medianPlays: number | null;
}

export interface CohortStats {
  players: number;
  rounds: number;
  updatedAt: number | null;
  games: CohortGameStats[];
}

export type ComparisonMetric = 'time' | 'passRate' | 'score';

export interface PlayerComparison {
  gameId: string;
  title: string;
  /** 比较所针对的规格。 */
  spec?: string;
  metric: ComparisonMetric;
  metricLabel: string;
  /** 自己的指标值。 */
  value: number;
  /** 0–100，越高表示超过越多玩家。 */
  percentile: number;
  /** 参与比较的其他玩家数量。 */
  sample: number;
  /** 指标是越大越好还是越小越好。 */
  better: 'higher' | 'lower';
}

/** 给报告用的精简群体信息。 */
export interface CohortSummary {
  players: number;
  totalRounds: number;
  comparisons: PlayerComparison[];
  games: {
    title: string;
    spec: string | null;
    players: number;
    medianPassRate: number | null;
    medianBestTimeMs: number | null;
  }[];
}

/** 服务端 /api/cohort 返回的群体概览，只含汇总量与自己的对比。 */
export interface CohortGameOverview {
  gameId: string;
  title: string;
  spec: string | null;
  players: number;
  plays: number;
  medianPassRate: number | null;
  medianBestTimeMs: number | null;
  medianPlays: number | null;
}

export interface CohortOverview {
  players: number;
  rounds: number;
  updatedAt: number | null;
  games: CohortGameOverview[];
  comparisons: PlayerComparison[];
}
