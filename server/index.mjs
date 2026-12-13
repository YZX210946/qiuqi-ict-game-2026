/**
 * Render Web Service：
 *   - 托管 dist/ 静态站点
 *   - 跨玩家匿名数据 API（Postgres 或本地 JSON）
 *   - 同源 AI 代理（DEEPSEEK_API_KEY 只放在服务端）
 *
 * 环境变量：
 *   PORT / DATABASE_URL / DEEPSEEK_API_KEY / AI_BASE_URL / AI_MODEL / DIST_DIR
 */
import { createServer } from 'node:http';
import { timingSafeEqual } from 'node:crypto';
import { readFile, stat } from 'node:fs/promises';
import { extname, join, resolve, sep } from 'node:path';
import { pathToFileURL } from 'node:url';

import { normalizeCohortSnapshot } from '../src/lib/cohort/snapshot.ts';
import { computeAdminStats } from './adminStats.mjs';
import { buildCohortOverview } from './cohort.mjs';
import { fetchResearch } from './research.mjs';
import { createStore, normalizePlayerId, normalizeRounds } from './store.mjs';

const root = resolve(process.cwd(), process.env.DIST_DIR ?? 'dist');
const upstreamBase = (process.env.AI_BASE_URL ?? 'https://api.deepseek.com/v1').replace(
  /\/+$/,
  '',
);
const apiKey = (process.env.DEEPSEEK_API_KEY ?? process.env.AI_API_KEY ?? '').trim();
const adminToken = (process.env.ADMIN_TOKEN ?? '').trim();
const model = (process.env.AI_MODEL ?? 'deepseek-chat').trim();
const upstreamEndpoint = /\/chat\/completions$/i.test(upstreamBase)
  ? upstreamBase
  : `${upstreamBase}/chat/completions`;

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.ico': 'image/x-icon',
  '.svg': 'image/svg+xml',
  '.ttf': 'font/ttf',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.wav': 'audio/wav',
};

const CORS = {
  'Access-Control-Allow-Origin': process.env.CORS_ORIGIN ?? '*',
  'Access-Control-Allow-Methods': 'GET, POST, DELETE, OPTIONS',
  'Access-Control-Allow-Headers': 'content-type, authorization',
  'Access-Control-Max-Age': '86400',
};

const buckets = new Map();
function rateLimited(ip, limit = 60) {
  const now = Date.now();
  const windowMs = 60_000;
  const bucket = buckets.get(ip);
  if (!bucket || now - bucket.startedAt >= windowMs) {
    buckets.set(ip, { startedAt: now, count: 1 });
    return false;
  }
  bucket.count += 1;
  return bucket.count > limit;
}

function clientIp(request) {
  return (
    request.headers['x-forwarded-for']?.toString().split(',')[0]?.trim() ||
    request.socket.remoteAddress ||
    'unknown'
  );
}

function readBody(request, limit = 512 * 1024) {
  return new Promise((resolvePromise, reject) => {
    let size = 0;
    const chunks = [];
    request.on('data', (chunk) => {
      size += chunk.length;
      if (size > limit) {
        reject(new Error('请求内容过大'));
        request.destroy();
        return;
      }
      chunks.push(chunk);
    });
    request.on('end', () => resolvePromise(Buffer.concat(chunks).toString('utf8')));
    request.on('error', reject);
  });
}

function sendJson(response, status, payload) {
  response.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    ...CORS,
  });
  response.end(JSON.stringify(payload));
}

function authorizedAdmin(request) {
  if (!adminToken) return false;
  const authorization = String(request.headers.authorization ?? '');
  const bearer = authorization.startsWith('Bearer ') ? authorization.slice(7).trim() : '';
  const custom = String(request.headers['x-admin-token'] ?? '').trim();
  const supplied = bearer || custom;
  if (!supplied) return false;
  const left = Buffer.from(supplied);
  const right = Buffer.from(adminToken);
  return left.length === right.length && timingSafeEqual(left, right);
}

async function proxyAi(request, response) {
  if (request.method === 'OPTIONS') {
    response.writeHead(204, CORS);
    response.end();
    return;
  }
  if (request.method !== 'POST') {
    sendJson(response, 405, { error: { message: '只支持 POST' } });
    return;
  }
  if (rateLimited(clientIp(request), 40)) {
    sendJson(response, 429, { error: { message: '请求太频繁，请稍后再试。' } });
    return;
  }
  if (!apiKey) {
    sendJson(response, 503, {
      error: { message: '服务端还没有配置 DEEPSEEK_API_KEY。' },
    });
    return;
  }

  let payload;
  try {
    payload = JSON.parse(await readBody(request));
  } catch (error) {
    sendJson(response, 400, {
      error: { message: error instanceof Error ? error.message : '请求 JSON 无效' },
    });
    return;
  }
  if (!Array.isArray(payload.messages)) {
    sendJson(response, 400, { error: { message: 'messages 字段缺失' } });
    return;
  }

  const maxTokens = Math.min(Math.max(Number(payload.max_tokens) || 700, 32), 900);
  const body = JSON.stringify({
    model,
    messages: payload.messages,
    temperature: Number.isFinite(Number(payload.temperature))
      ? Math.min(Math.max(Number(payload.temperature), 0), 1.5)
      : 0.7,
    max_tokens: maxTokens,
    stream: false,
  });

  try {
    const upstream = await fetch(upstreamEndpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
      },
      body,
      signal: AbortSignal.timeout(45_000),
    });
    const text = await upstream.text();
    response.writeHead(upstream.status, {
      'Content-Type':
        upstream.headers.get('content-type') ?? 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
      ...CORS,
    });
    response.end(text);
  } catch (error) {
    sendJson(response, 502, {
      error: {
        message:
          error instanceof Error && error.name === 'TimeoutError'
            ? '上游 AI 响应超时'
            : '上游 AI 连接失败',
      },
    });
  }
}

async function serveStatic(request, response, pathname) {
  const isAsset = pathname.startsWith('/assets/') || pathname.startsWith('/_expo/');
  let filePath = join(root, pathname === '/' ? 'index.html' : pathname);
  if (!filePath.startsWith(root + sep) && filePath !== root) {
    response.writeHead(403);
    response.end('forbidden');
    return;
  }

  try {
    const info = await stat(filePath);
    if (info.isDirectory()) throw new Error('directory');
  } catch {
    if (extname(pathname)) {
      response.writeHead(404);
      response.end('not found');
      return;
    }
    filePath = join(root, 'index.html');
  }

  try {
    const body = await readFile(filePath);
    response.writeHead(200, {
      'Content-Type': MIME[extname(filePath)] ?? 'application/octet-stream',
      'Cache-Control': isAsset ? 'public, max-age=31536000, immutable' : 'no-cache',
    });
    response.end(body);
  } catch {
    response.writeHead(404);
    response.end('not found');
  }
}

export async function startServer(options = {}) {
  const store = options.store ?? (await createStore());
  await store.init();

  const server = createServer(async (request, response) => {
    const url = new URL(
      request.url ?? '/',
      `http://${request.headers.host ?? 'localhost'}`,
    );
    let pathname;
    try {
      pathname = decodeURIComponent(url.pathname);
    } catch {
      response.writeHead(400);
      response.end('bad request');
      return;
    }

    if (request.method === 'OPTIONS') {
      response.writeHead(204, CORS);
      response.end();
      return;
    }

    if (pathname === '/healthz') {
      sendJson(response, 200, {
        ok: true,
        aiConfigured: Boolean(apiKey),
        adminConfigured: Boolean(adminToken),
        model,
        storage: process.env.DATABASE_URL ? 'postgres' : 'file',
      });
      return;
    }

    if (pathname === '/admin' || pathname === '/admin/' || pathname === '/admin.html') {
      try {
        const html = await readFile(new URL('./admin.html', import.meta.url), 'utf8');
        response.writeHead(200, {
          'Content-Type': 'text/html; charset=utf-8',
          'Cache-Control': 'no-store',
          'X-Robots-Tag': 'noindex, nofollow',
          'X-Frame-Options': 'DENY',
          'Referrer-Policy': 'no-referrer',
        });
        response.end(html);
      } catch {
        response.writeHead(500);
        response.end('admin page not found');
      }
      return;
    }

    if (pathname === '/api/admin/stats' && request.method === 'GET') {      if (rateLimited(clientIp(request), 30)) {
        sendJson(response, 429, { error: { message: '请求太频繁，请稍后再试。' } });
        return;
      }
      if (!adminToken) {
        sendJson(response, 503, {
          error: { message: '服务端还没有配置 ADMIN_TOKEN。' },
        });
        return;
      }
      if (!authorizedAdmin(request)) {
        sendJson(response, 401, { error: { message: '需要作者 token。' } });
        return;
      }
      const days = Number(url.searchParams.get('days') ?? 14);
      try {
        const dump = await store.dumpForStats();
        const stats = computeAdminStats({ ...dump, days, now: Date.now() });
        sendJson(response, 200, stats);
      } catch (error) {
        console.error('admin stats failed', error);
        sendJson(response, 500, { error: { message: '统计失败' } });
      }
      return;
    }

    const syncMatch = pathname.match(/^\/api\/players\/([A-Za-z0-9_-]{8,64})\/sync$/);
    if (syncMatch && request.method === 'POST') {
      if (rateLimited(clientIp(request), 60)) {
        sendJson(response, 429, { error: { message: '同步太频繁，请稍后再试。' } });
        return;
      }
      const playerId = normalizePlayerId(syncMatch[1]);
      if (!playerId) {
        sendJson(response, 400, { error: { message: 'playerId 无效' } });
        return;
      }
      let body;
      try {
        body = JSON.parse(await readBody(request));
      } catch (error) {
        sendJson(response, 400, {
          error: { message: error instanceof Error ? error.message : '请求 JSON 无效' },
        });
        return;
      }
      const snapshot = normalizeCohortSnapshot(body.snapshot);
      if (!snapshot) {
        sendJson(response, 400, { error: { message: 'snapshot 无效' } });
        return;
      }
      try {
        await store.upsertPlayer(playerId, snapshot, normalizeRounds(body.rounds));
        sendJson(response, 200, { ok: true });
      } catch (error) {
        console.error('sync failed', error);
        sendJson(response, 500, { error: { message: '写入失败' } });
      }
      return;
    }

    const deleteMatch = pathname.match(/^\/api\/players\/([A-Za-z0-9_-]{8,64})$/);
    if (deleteMatch && request.method === 'DELETE') {
      const playerId = normalizePlayerId(deleteMatch[1]);
      if (!playerId) {
        sendJson(response, 400, { error: { message: 'playerId 无效' } });
        return;
      }
      try {
        await store.deletePlayer(playerId);
        sendJson(response, 200, { ok: true });
      } catch (error) {
        console.error('delete failed', error);
        sendJson(response, 500, { error: { message: '删除失败' } });
      }
      return;
    }

    if (pathname.startsWith('/api/players/')) {
      sendJson(response, 404, { error: { message: 'playerId 或路径无效' } });
      return;
    }

    if (pathname === '/api/research' && request.method === 'POST') {
      if (rateLimited(clientIp(request), 30)) {
        sendJson(response, 429, { error: { message: '检索太频繁，请稍后再试。' } });
        return;
      }
      let body;
      try {
        body = JSON.parse(await readBody(request, 64 * 1024));
      } catch (error) {
        sendJson(response, 400, {
          error: { message: error instanceof Error ? error.message : '请求 JSON 无效' },
        });
        return;
      }
      const gameIds = Array.isArray(body.gameIds)
        ? body.gameIds.filter((id) => typeof id === 'string').slice(0, 6)
        : [];
      try {
        const result = await fetchResearch(gameIds);
        sendJson(response, 200, result);
      } catch (error) {
        console.error('research failed', error);
        sendJson(response, 500, { error: { message: '联网检索失败' } });
      }
      return;
    }

    if (pathname === '/api/cohort' && request.method === 'GET') {
      const requested = url.searchParams.get('playerId') ?? '';
      const playerId = normalizePlayerId(requested);
      try {
        const snapshots = await store.listSnapshots(2000);
        const overview = buildCohortOverview(snapshots, playerId);
        sendJson(response, 200, overview);
      } catch (error) {
        console.error('cohort failed', error);
        sendJson(response, 500, { error: { message: '读取群体数据失败' } });
      }
      return;
    }

    if (pathname === '/api/ai' || pathname.startsWith('/api/ai/')) {
      await proxyAi(request, response);
      return;
    }

    if (request.method !== 'GET' && request.method !== 'HEAD') {
      response.writeHead(405);
      response.end('method not allowed');
      return;
    }

    await serveStatic(request, response, pathname);
  });

  const port = options.port ?? Number(process.env.PORT ?? 10000);
  await new Promise((resolvePromise, reject) => {
    server.once('error', reject);
    server.listen(port, '0.0.0.0', resolvePromise);
  });

  return { server, store, port: server.address().port };
}

const isMain =
  process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href;

if (isMain) {
  startServer()
    .then(({ port }) => {
      console.log(`qiuqi server on http://0.0.0.0:${port}`);
      console.log(`AI proxy: ${upstreamEndpoint} model=${model} configured=${Boolean(apiKey)}`);
      console.log(`storage: ${process.env.DATABASE_URL ? 'postgres' : 'file'}`);
    })
    .catch((error) => {
      console.error(error);
      process.exitCode = 1;
    });
}
