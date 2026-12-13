/**
 * AI 分析功能的 Web 验收截图脚本。
 *
 * 前置：
 *   1. node tools/serve_dist.mjs 8090
 *   2. node tools/mock_ai.mjs 8787
 *   3. 以 --remote-debugging-port=9222 启动 Chrome
 * 运行：node tools/capture_ai.mjs
 */
import { mkdirSync, writeFileSync } from 'node:fs';

const BASE_URL = process.env.CAPTURE_BASE_URL ?? 'http://127.0.0.1:8090';
const DEBUG_URL = 'http://127.0.0.1:9222';
const OUT_DIR = 'screenshots';
const DEPLOYED = process.env.CAPTURE_DEPLOYED === '1';

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function waitForTarget() {
  for (let attempt = 0; attempt < 80; attempt += 1) {
    try {
      const response = await fetch(`${DEBUG_URL}/json/list`);
      const targets = await response.json();
      const page = targets.find((target) => target.type === 'page');
      if (page) return page;
    } catch {
      // Chrome 还没就绪。
    }
    await sleep(300);
  }
  throw new Error('Chrome debugging target not found');
}

const MINUTE = 60_000;
const DAY = 24 * 60 * MINUTE;

function seedRounds() {
  const now = Date.now();
  const make = (gameId, minutesAgo, durationMs, outcome, extra = {}) => ({
    gameId,
    at: now - minutesAgo * MINUTE,
    durationMs,
    outcome,
    ...extra,
  });

  return [
    make('sliding-puzzle', 2 * 24 * 60 + 300, 95_000, 'passed', {
      score: 95_000,
      correct: 42,
      spec: '3×3 · 数字',
    }),
    make('sliding-puzzle', 2 * 24 * 60 + 250, 40_000, 'abandoned', {
      correct: 18,
      spec: '3×3 · 数字',
    }),
    make('color-match', 2 * 24 * 60 + 200, 45_000, 'ended', {
      score: 6,
      maxCombo: 6,
      spec: '每题 2 秒',
    }),
    make('schulte', 2 * 24 * 60 + 150, 45_000, 'passed', {
      score: 45_000,
      errors: 2,
      spec: '25 数字 · 方格',
    }),
    make('schulte', 2 * 24 * 60 + 120, 38_000, 'failed', {
      errors: 3,
      spec: '25 数字 · 方格',
    }),
    make('sudoku', 24 * 60 + 300, 110_000, 'passed', {
      score: 110_000,
      errors: 2,
      spec: '4×4',
    }),
    make('nonogram', 24 * 60 + 250, 150_000, 'failed', {
      errors: 3,
      spec: '6×6',
    }),
    make('nonogram', 24 * 60 + 200, 130_000, 'failed', {
      errors: 3,
      spec: '6×6',
    }),
    make('whack-a-mole', 24 * 60 + 150, 30_000, 'passed', {
      score: 4,
      errors: 5,
      maxCombo: 3,
      spec: '30 秒 · 9 个洞',
    }),
    make('attention-ball', 24 * 60 + 100, 25_000, 'passed', {
      score: 14,
      spec: '14 颗球',
    }),
    make('key-path', 24 * 60 + 50, 60_000, 'failed', {
      score: 2,
      errors: 1,
      spec: '5×5 · 4 把钥匙',
    }),
    make('value-path', 24 * 60 + 20, 70_000, 'passed', {
      score: 128,
      correct: 1,
      spec: '4×4',
    }),
    make('schulte', 120, 32_000, 'passed', {
      score: 32_000,
      errors: 0,
      spec: '36 数字 · 星形',
    }),
    make('schulte', 90, 40_000, 'passed', {
      score: 40_000,
      errors: 1,
      spec: '36 数字 · 星形',
    }),
    make('color-match', 60, 90_000, 'ended', {
      score: 12,
      maxCombo: 12,
      spec: '每题 2 秒',
    }),
    make('whack-a-mole', 30, 30_000, 'passed', {
      score: 7,
      errors: 3,
      maxCombo: 5,
      spec: '30 秒 · 9 个洞',
    }),
    make('sudoku', 10, 90_000, 'passed', {
      score: 90_000,
      errors: 0,
      spec: '4×4',
    }),
  ];
}

async function main() {
  mkdirSync(OUT_DIR, { recursive: true });
  const target = await waitForTarget();
  const socket = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((resolve, reject) => {
    socket.onopen = resolve;
    socket.onerror = reject;
  });

  let sequence = 0;
  const pending = new Map();
  const loadWaiters = [];
  let loaded = false;

  socket.onmessage = (event) => {
    const message = JSON.parse(event.data);
    if (message.id && pending.has(message.id)) {
      const { resolve, reject } = pending.get(message.id);
      pending.delete(message.id);
      if (message.error) reject(new Error(message.error.message));
      else resolve(message.result);
    }
    if (message.method === 'Page.loadEventFired') {
      loaded = true;
      while (loadWaiters.length) loadWaiters.shift()();
    }
    if (message.method === 'Runtime.exceptionThrown') {
      const details = message.params?.exceptionDetails;
      console.log('PAGE ERROR:', details?.text, details?.exception?.description ?? '');
    }
  };

  const send = (method, params = {}) =>
    new Promise((resolve, reject) => {
      const id = ++sequence;
      pending.set(id, { resolve, reject });
      socket.send(JSON.stringify({ id, method, params }));
    });

  const waitForLoad = () =>
    new Promise((resolve) => {
      if (loaded) {
        resolve();
        return;
      }
      loadWaiters.push(resolve);
      setTimeout(resolve, 8000);
    });

  const evaluate = async (expression) => {
    const result = await send('Runtime.evaluate', {
      expression,
      returnByValue: true,
      awaitPromise: true,
    });
    if (result.exceptionDetails) {
      throw new Error(result.exceptionDetails.text ?? 'evaluate failed');
    }
    return result.result?.value;
  };

  const reload = async () => {
    loaded = false;
    const loadPromise = waitForLoad();
    await send('Page.reload', { ignoreCache: true });
    await loadPromise;
    await sleep(2200);
  };

  const clickByText = async (text, sleepMs = 900) => {
    const clicked = await evaluate(`(() => {
      const nodes = [...document.querySelectorAll('[role="button"], button')];
      const target = nodes.find((node) => (node.textContent || '').includes(${JSON.stringify(text)}));
      if (!target) return false;
      target.click();
      return true;
    })()`);
    await sleep(sleepMs);
    return clicked;
  };

  const clickByLabel = async (label, sleepMs = 900) => {
    const clicked = await evaluate(`(() => {
      const nodes = [...document.querySelectorAll('[role="button"], [role="switch"], button')];
      const target = nodes.find((node) => node.getAttribute('aria-label') === ${JSON.stringify(label)});
      if (!target) return false;
      target.click();
      return true;
    })()`);
    await sleep(sleepMs);
    return clicked;
  };

  const scrollToText = async (text) => {
    const scrolled = await evaluate(`(() => {
      const nodes = [...document.querySelectorAll('div, span')];
      const target = nodes.find((node) => (node.textContent || '').trim() === ${JSON.stringify(text)});
      if (!target) return false;
      target.scrollIntoView({ block: 'center' });
      return true;
    })()`);
    await sleep(500);
    return scrolled;
  };

  const shot = async (name) => {
    const { data } = await send('Page.captureScreenshot', { format: 'png', fromSurface: true });
    writeFileSync(`${OUT_DIR}/${name}.png`, Buffer.from(data, 'base64'));
    console.log(`saved ${name}.png`);
  };

  await send('Page.enable');
  await send('Runtime.enable');
  await send('Emulation.setDeviceMetricsOverride', {
    width: 390,
    height: 844,
    deviceScaleFactor: 2,
    mobile: true,
    screenWidth: 390,
    screenHeight: 844,
  });

  const loadPromise = waitForLoad();
  await send('Page.navigate', { url: BASE_URL });
  await loadPromise;
  await sleep(2600);

  if (DEPLOYED) {
    await shot('40-deployed-home');
    console.log('open deployed analysis:', await clickByText('AI 分析'));
    await sleep(1000);
    await shot('41-deployed-analysis');
    await clickByLabel('返回');
    await clickByLabel('设置');
    await scrollToText('AI 分析');
    await sleep(500);
    await shot('42-deployed-settings');
    console.log(
      'deployed bundle markers:',
      await evaluate(`document.body.innerText.includes('AI 分析')`),
    );
    socket.close();
    return;
  }

  // 1. 空状态
  await evaluate('localStorage.clear()');
  await reload();
  await shot('30-home-ai-entry');
  console.log('open analysis:', await clickByText('AI 分析'));
  await sleep(800);
  await shot('31-ai-empty');

  // 2. 注入一批评测数据
  await clickByLabel('返回');
  const rounds = seedRounds();
  await evaluate(
    `localStorage.setItem('qiuqi.telemetry.rounds.v1', ${JSON.stringify(JSON.stringify(rounds))})`,
  );
  await reload();
  console.log('open analysis with data:', await clickByText('AI 分析'));
  await sleep(1200);
  await shot('32-ai-overview');

  // 3. 本地规则报告
  console.log('local report:', await clickByText('生成离线报告'));
  await scrollToText('AI 分析报告');
  await sleep(600);
  await shot('33-ai-local-report');

  // 4. 指向本地 mock 的 AI 报告
  await evaluate(
    `localStorage.setItem('qiuqi.settings.ai.v1', ${JSON.stringify(
      JSON.stringify({
        baseUrl: 'http://127.0.0.1:8787/v1',
        model: 'mock-deepseek',
        apiKey: '',
      }),
    )})`,
  );
  await clickByLabel('返回');
  await clickByText('AI 分析', 1200);
  console.log('ai report:', await clickByText('重新生成', 500));
  await sleep(2200);
  await scrollToText('AI 分析报告');
  await sleep(600);
  await shot('34-ai-report');
  console.log(
    'ai badge:',
    await evaluate(`document.body.innerText.includes('AI 生成')`),
  );

  // 5. 设置页
  console.log('open settings:', await clickByLabel('AI 设置'));
  await scrollToText('AI 分析');
  await sleep(400);
  await shot('35-ai-settings');

  // 6. 每局结束的即时点评（颜色反应自然超时）
  await clickByLabel('返回');
  await sleep(500);
  console.log('expand games:', await clickByText('选择游戏', 600));
  await evaluate(`localStorage.setItem('qiuqi.tutorial.color-match.v6', 'true')`);
  console.log('open color game:', await clickByText('颜色反应', 1200));
  await sleep(3000);
  await sleep(1800);
  await shot('36-round-comment');
  console.log(
    'ai comment:',
    await evaluate(`document.body.innerText.includes('AI 点评')`),
  );

  console.log(
    'round count:',
    await evaluate(`JSON.parse(localStorage.getItem('qiuqi.telemetry.rounds.v1') || '[]').length`),
  );

  socket.close();
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
