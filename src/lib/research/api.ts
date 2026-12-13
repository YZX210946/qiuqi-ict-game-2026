/** 调用后端 /api/research 做联网权威资料检索。 */

import { Platform } from 'react-native';

import type { ResearchReference, ResearchResult } from './types';

const ENV_API_BASE = (
  typeof process !== 'undefined' ? process.env.EXPO_PUBLIC_API_BASE_URL : undefined
)?.trim();
const API_BASE = (ENV_API_BASE || '/api').replace(/\/+$/, '');

const EMPTY: ResearchResult = { queries: [], fetchedAt: 0, references: [] };
const cache = new Map<string, ResearchResult>();
const CACHE_MS = 10 * 60 * 1000;

export async function fetchResearch(gameIds: readonly string[]): Promise<ResearchResult> {
  const key = [...new Set(gameIds)].sort().join(',');
  const cached = cache.get(key);
  if (cached && Date.now() - cached.fetchedAt < CACHE_MS) return cached;

  if (API_BASE.startsWith('/') && Platform.OS !== 'web') {
    return { ...EMPTY, error: 'App 内需要配置 EXPO_PUBLIC_API_BASE_URL。' };
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 40_000);
  try {
    const response = await fetch(`${API_BASE}/research`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ gameIds: [...new Set(gameIds)].slice(0, 6) }),
      signal: controller.signal,
    });
    const text = await response.text();
    if (!response.ok) {
      throw new Error(`HTTP ${response.status}`);
    }
    const data = JSON.parse(text) as Partial<ResearchResult>;
    const references = Array.isArray(data.references)
      ? data.references.filter(
          (item): item is ResearchReference =>
            Boolean(
              item &&
                typeof item.title === 'string' &&
                typeof item.url === 'string' &&
                typeof item.source === 'string',
            ),
        )
      : [];
    const result: ResearchResult = {
      queries: Array.isArray(data.queries) ? data.queries.filter((q) => typeof q === 'string') : [],
      fetchedAt: Number(data.fetchedAt) || Date.now(),
      references,
    };
    cache.set(key, result);
    return result;
  } catch (error) {
    return {
      ...EMPTY,
      error:
        (error as { name?: string })?.name === 'AbortError'
          ? '联网检索超时，本次报告未引用外部资料。'
          : '联网检索暂时不可用，本次报告未引用外部资料。',
    };
  } finally {
    clearTimeout(timer);
  }
}
