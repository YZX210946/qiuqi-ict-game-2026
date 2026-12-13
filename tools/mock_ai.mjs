/**
 * 本地 mock 的 OpenAI 兼容服务，仅用于验收 AI 报告与每局点评链路。
 * 启动：node tools/mock_ai.mjs [port]
 *
 * 页面里把 Base URL 填成 http://127.0.0.1:8787/v1、模型随便填，
 * 因为指向 localhost，客户端会认为已配置而不需要 API Key。
 */
import { createServer } from 'node:http';

const port = Number(process.argv[2] ?? 8787);

const REPORT = {
  headline: '你最近偏爱专注类玩法，节奏很稳。',
  highlights: [
    '累计 17 局、3 天，节奏一直稳定。',
    '舒尔特最快 32 秒，是目前最稳的一项。',
    '最近几局连续通过，状态在往上走。',
  ],
  cautions: ['数织两次都没提交通过，规格可能偏大。', '有 1 局拼图中途放弃。'],
  suggestions: [
    '数织先玩 6×6，把一次提交做对。',
    '颜色反应每次玩 5 分钟就够，不用追更长连对。',
    '试试还没玩过的寻钥之路。',
  ],
};

const COMMENT = '这局节奏不错，下一局可以再放松一点。';

const server = createServer(async (request, response) => {
  const cors = {
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Access-Control-Allow-Headers': 'authorization, content-type',
    'Access-Control-Max-Age': '86400',
  };

  if (request.method === 'OPTIONS') {
    response.writeHead(204, cors);
    response.end();
    return;
  }

  if (request.method !== 'POST' || !request.url?.includes('/chat/completions')) {
    response.writeHead(404, { ...cors, 'Content-Type': 'text/plain; charset=utf-8' });
    response.end('not found');
    return;
  }

  let body = '';
  for await (const chunk of request) body += chunk;

  let payload = {};
  try {
    payload = JSON.parse(body || '{}');
  } catch {
    response.writeHead(400, { ...cors, 'Content-Type': 'application/json' });
    response.end(JSON.stringify({ error: { message: 'invalid json' } }));
    return;
  }

  const messages = Array.isArray(payload.messages) ? payload.messages : [];
  const system = messages.find((message) => message.role === 'system')?.content ?? '';
  const user = messages.find((message) => message.role === 'user')?.content ?? '';

  let content;
  if (system.includes('只回复两个字')) {
    content = '可用';
  } else if (system.includes('数据分析助手') || user.includes('游戏明细')) {
    const report = {
      ...REPORT,
      highlights: [...REPORT.highlights],
    };
    if (user.includes('群体参考')) {
      report.highlights[0] = '在 4 位参与者里，你的舒尔特超过 67% 的人。';
    }
    content = JSON.stringify(report);
  } else {
    let round = {};
    try {
      round = JSON.parse(user);
    } catch {
      round = {};
    }
    content =
      round.结果 === '未通过' || round.结果 === '结束'
        ? '这局结束得有点快，下一轮先看清颜色再点。'
        : COMMENT;
  }

  // 模拟真实网络延迟，方便观察「正在分析」和点评替换。
  await new Promise((resolve) => setTimeout(resolve, 650));

  response.writeHead(200, { ...cors, 'Content-Type': 'application/json; charset=utf-8' });
  response.end(
    JSON.stringify({
      id: `mock-${Date.now()}`,
      object: 'chat.completion',
      created: Math.floor(Date.now() / 1000),
      model: payload.model ?? 'mock',
      choices: [
        {
          index: 0,
          message: { role: 'assistant', content },
          finish_reason: 'stop',
        },
      ],
      usage: { prompt_tokens: 0, completion_tokens: 0, total_tokens: 0 },
    }),
  );
});

server.listen(port, '127.0.0.1', () => {
  console.log(`mock AI listening on http://127.0.0.1:${port}/v1`);
});
