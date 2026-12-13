/** AI 相关的基础类型。不包含任何 React Native 依赖。 */

import type { ResearchReference } from '../research/types';

export interface ChatMessage {
  role: 'system' | 'user' | 'assistant';
  content: string;
}

/** OpenAI 兼容接口的配置，默认指向 DeepSeek。 */
export interface AiConfig {
  /** 例如 https://api.deepseek.com/v1（会自动补 /chat/completions）。 */
  baseUrl: string;
  model: string;
  apiKey: string;
}

// Expo 会在打包时把 EXPO_PUBLIC_* 直接内联成字面量，所以这里必须写成静态成员访问。
const ENV_AI_BASE_URL =
  typeof process !== 'undefined' ? process.env.EXPO_PUBLIC_AI_BASE_URL : undefined;
const ENV_AI_MODEL =
  typeof process !== 'undefined' ? process.env.EXPO_PUBLIC_AI_MODEL : undefined;

export const DEFAULT_AI_BASE_URL =
  (ENV_AI_BASE_URL ?? '').trim() || 'https://api.deepseek.com/v1';
export const DEFAULT_AI_MODEL = (ENV_AI_MODEL ?? '').trim() || 'deepseek-chat';

export const DEFAULT_AI_CONFIG: AiConfig = {
  baseUrl: DEFAULT_AI_BASE_URL,
  model: DEFAULT_AI_MODEL,
  apiKey: '',
};

/** 报告的结构：AI 与本地兜底共用同一套字段，界面只认这一种。 */
export interface AnalysisReport {
  headline: string;
  highlights: string[];
  cautions: string[];
  suggestions: string[];
  source: 'ai' | 'local';
  generatedAt: number;
  /** 本次报告联网检索到的权威资料；模型只能引用这些条目。 */
  references?: ResearchReference[];
}
