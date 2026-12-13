/** AI 配置的本地读写。Key 只保存在本机，不会上传到除所填服务之外的任何地方。 */

import { readJson, writeJson } from '../storage';
import {
  DEFAULT_AI_BASE_URL,
  DEFAULT_AI_CONFIG,
  DEFAULT_AI_MODEL,
  type AiConfig,
} from './types';

const AI_CONFIG_KEY = 'qiuqi.settings.ai.v1';
const ROUND_COMMENT_KEY = 'qiuqi.settings.ai-comment.v1';

export function normalizeAiConfig(raw: unknown): AiConfig {
  const value = (raw ?? {}) as Partial<AiConfig>;
  const baseUrl =
    typeof value.baseUrl === 'string' && value.baseUrl.trim()
      ? value.baseUrl.trim()
      : DEFAULT_AI_BASE_URL;
  const model =
    typeof value.model === 'string' && value.model.trim()
      ? value.model.trim()
      : DEFAULT_AI_MODEL;
  const apiKey = typeof value.apiKey === 'string' ? value.apiKey.trim() : '';
  return { baseUrl, model, apiKey };
}

export async function loadAiConfig(): Promise<AiConfig> {
  const raw = await readJson<unknown>(AI_CONFIG_KEY, null);
  if (!raw) return { ...DEFAULT_AI_CONFIG };
  return normalizeAiConfig(raw);
}

export async function saveAiConfig(config: AiConfig): Promise<void> {
  await writeJson(AI_CONFIG_KEY, normalizeAiConfig(config));
}

/**
 * 是否可以直接调用：有 Key，或指向本机代理（本机代理不需要在客户端放 Key）。
 */
export function isAiConfigured(config: AiConfig): boolean {
  if (config.apiKey.trim()) return true;
  const baseUrl = config.baseUrl.trim();
  return (
    /^https?:\/\/(localhost|127\.0\.0\.1|\[::1\])(:\d+)?/i.test(baseUrl) ||
    baseUrl.startsWith('/')
  );
}

export async function loadRoundCommentEnabled(): Promise<boolean> {
  return (await readJson<unknown>(ROUND_COMMENT_KEY, true)) !== false;
}

export async function saveRoundCommentEnabled(enabled: boolean): Promise<void> {
  await writeJson(ROUND_COMMENT_KEY, enabled);
}
