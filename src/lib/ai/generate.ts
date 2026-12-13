/** 把「数据 → 提示词 → 模型 → 结构化结果」串起来。 */

import { buildReportMessages, buildRoundCommentMessages, parseReportContent } from '../analysis/report';
import type { PlayerProfile } from '../analysis/metrics';
import type { CohortSummary } from '../cohort/types';
import type { RoundCommentContext } from '../analysis/report';
import type { ResearchReference } from '../research/types';
import type { RoundRecord } from '../rounds';
import { AiError, chatCompletion } from './client';
import type { AiConfig, AnalysisReport } from './types';

export async function generateAiReport(
  profile: PlayerProfile,
  config: AiConfig,
  cohort?: CohortSummary | null,
  references?: readonly ResearchReference[] | null,
): Promise<AnalysisReport> {
  const content = await chatCompletion(
    config,
    buildReportMessages(profile, cohort, references),
    {
      temperature: 0.6,
      maxTokens: 900,
    },
  );
  const parsed = parseReportContent(content);
  if (!parsed) {
    throw new AiError('AI 返回的报告格式无法解析，请重试。');
  }
  return {
    headline: parsed.headline,
    highlights: parsed.highlights,
    cautions: parsed.cautions,
    suggestions: parsed.suggestions,
    source: 'ai',
    generatedAt: Date.now(),
    ...(references && references.length > 0
      ? { references: references.slice(0, 6) }
      : {}),
  };
}

function cleanComment(content: string): string {
  const firstLine =
    content
      .split(/\r?\n/)
      .map((line) => line.trim())
      .find(Boolean) ?? '';
  return firstLine
    .replace(/^["'「『]|["'」』]$/g, '')
    .replace(/\*\*/g, '')
    .slice(0, 60);
}

export async function generateAiRoundComment(
  record: RoundRecord,
  context: RoundCommentContext,
  config: AiConfig,
): Promise<string> {
  const content = await chatCompletion(config, buildRoundCommentMessages(record, context), {
    temperature: 0.6,
    maxTokens: 120,
  });
  const comment = cleanComment(content);
  if (!comment) throw new AiError('AI 没有返回点评内容。');
  return comment;
}
