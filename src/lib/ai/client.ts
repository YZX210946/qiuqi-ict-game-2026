/** OpenAI 兼容的 Chat Completions 客户端。只使用 fetch，不引入额外依赖。 */

import type { AiConfig, ChatMessage } from './types';

export class AiError extends Error {
  readonly status?: number;

  constructor(message: string, status?: number) {
    super(message);
    this.name = 'AiError';
    this.status = status;
  }
}

/** 允许用户填到 /v1 或完整的 /v1/chat/completions。 */
export function resolveChatEndpoint(baseUrl: string): string {
  const trimmed = baseUrl.trim().replace(/\/+$/, '');
  if (!trimmed) throw new AiError('请先在设置里填写 API 地址');
  if (/\/chat\/completions$/i.test(trimmed)) return trimmed;
  return `${trimmed}/chat/completions`;
}

function describeFailure(status: number, body: string): string {
  let detail = '';
  try {
    const parsed = JSON.parse(body) as { error?: { message?: unknown }; message?: unknown };
    const message = parsed.error?.message ?? parsed.message;
    if (typeof message === 'string') detail = message.trim().slice(0, 120);
  } catch {
    detail = body.trim().slice(0, 120);
  }

  switch (status) {
    case 401:
    case 403:
      return 'API Key 无效或没有权限，请到设置里检查。';
    case 404:
      return '接口地址或模型名不正确，请检查 Base URL 与模型。';
    case 429:
      return '请求太频繁或额度不足，稍后再试。';
    default:
      return detail
        ? `AI 服务返回 ${status}：${detail}`
        : `AI 服务返回 ${status}，请稍后再试。`;
  }
}

export interface CompletionOptions {
  temperature?: number;
  maxTokens?: number;
  timeoutMs?: number;
}

export async function chatCompletion(
  config: AiConfig,
  messages: ChatMessage[],
  options: CompletionOptions = {},
): Promise<string> {
  const endpoint = resolveChatEndpoint(config.baseUrl);
  const model = config.model.trim();
  if (!model) throw new AiError('请先在设置里填写模型名');

  const { temperature = 0.7, maxTokens = 700, timeoutMs = 45_000 } = options;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const response = await fetch(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(config.apiKey.trim()
          ? { Authorization: `Bearer ${config.apiKey.trim()}` }
          : {}),
      },
      body: JSON.stringify({
        model,
        messages,
        temperature,
        max_tokens: maxTokens,
        stream: false,
      }),
      signal: controller.signal,
    });

    const text = await response.text();
    if (!response.ok) {
      throw new AiError(describeFailure(response.status, text), response.status);
    }

    let data: unknown;
    try {
      data = JSON.parse(text);
    } catch {
      throw new AiError('AI 返回的内容不是合法 JSON。');
    }

    const content = (data as { choices?: { message?: { content?: unknown } }[] })?.choices?.[0]
      ?.message?.content;
    if (typeof content !== 'string' || !content.trim()) {
      throw new AiError('AI 没有返回内容，请稍后再试。');
    }
    return content.trim();
  } catch (error) {
    if (error instanceof AiError) throw error;
    if ((error as { name?: string })?.name === 'AbortError') {
      throw new AiError('AI 响应超时，请检查网络后再试。');
    }
    const message = error instanceof Error ? error.message : '网络异常';
    throw new AiError(`连接 AI 失败：${message}`);
  } finally {
    clearTimeout(timer);
  }
}
