/** 最近一次 AI 报告的缓存，回到页面时不用重复生成。 */

import { readJson, writeJson } from '../storage';
import type { ResearchReference } from '../research/types';
import type { AnalysisReport } from './types';

const REPORT_CACHE_KEY = 'qiuqi.ai.report.v1';

function cachedReferences(value: unknown): ResearchReference[] | undefined {
  if (!Array.isArray(value)) return undefined;
  const references = value
    .filter(
      (item): item is ResearchReference =>
        Boolean(
          item &&
            typeof item.title === 'string' &&
            typeof item.source === 'string' &&
            typeof item.url === 'string',
        ),
    )
    .map((item) => ({
      title: item.title.slice(0, 200),
      source: item.source.slice(0, 120),
      year: Number.isFinite(Number(item.year)) ? Number(item.year) : null,
      authors: typeof item.authors === 'string' ? item.authors.slice(0, 200) : '',
      snippet: typeof item.snippet === 'string' ? item.snippet.slice(0, 400) : '',
      url: item.url,
    }));
  return references.length > 0 ? references : undefined;
}

export interface CachedReport {
  report: AnalysisReport;
  /** 生成时已记录的局数，用于提示数据是否已经变化。 */
  roundsTotal: number;
}

export async function loadCachedReport(): Promise<CachedReport | null> {
  const raw = await readJson<unknown>(REPORT_CACHE_KEY, null);
  if (!raw || typeof raw !== 'object') return null;
  const value = raw as Partial<CachedReport>;
  const report = value.report as Partial<AnalysisReport> | undefined;
  if (
    !report ||
    typeof report.headline !== 'string' ||
    !Array.isArray(report.highlights) ||
    !Array.isArray(report.cautions) ||
    !Array.isArray(report.suggestions) ||
    (report.source !== 'ai' && report.source !== 'local')
  ) {
    return null;
  }
  return {
    report: {
      headline: report.headline,
      highlights: report.highlights.filter((item): item is string => typeof item === 'string'),
      cautions: report.cautions.filter((item): item is string => typeof item === 'string'),
      suggestions: report.suggestions.filter((item): item is string => typeof item === 'string'),
      source: report.source,
      generatedAt: Number(report.generatedAt) || Date.now(),
      ...(cachedReferences(report.references)
        ? { references: cachedReferences(report.references) }
        : {}),
    },
    roundsTotal: Number(value.roundsTotal) || 0,
  };
}

export async function saveCachedReport(
  report: AnalysisReport,
  roundsTotal: number,
): Promise<void> {
  await writeJson(REPORT_CACHE_KEY, { report, roundsTotal });
}

export async function clearCachedReport(): Promise<void> {
  await writeJson(REPORT_CACHE_KEY, null);
}
