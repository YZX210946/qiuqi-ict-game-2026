/** 用 Render CLI 登录后保存的 token 调 Render REST API。 */
import { readFileSync } from 'node:fs';

const CONFIG = 'D:\\Develop\\ICT创新赛\\.home\\.render\\cli.yaml';

export function renderToken() {
  const text = readFileSync(CONFIG, 'utf8');
  const match = text.match(/api:\s*\n\s*key:\s*(\S+)/);
  if (!match) throw new Error('Render CLI token 不存在');
  return match[1];
}

export async function renderApi(path, init = {}) {
  const token = renderToken();
  const response = await fetch(`https://api.render.com/v1${path}`, {
    ...init,
    headers: {
      Accept: 'application/json',
      Authorization: `Bearer ${token}`,
      ...(init.body ? { 'Content-Type': 'application/json' } : {}),
      ...(init.headers ?? {}),
    },
  });
  const text = await response.text();
  let data = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = text;
  }
  return { status: response.status, data };
}

if (process.argv[1]?.endsWith('render_api.mjs')) {
  const result = await renderApi('/owners');
  console.log(result.status, JSON.stringify(result.data).slice(0, 800));
}
