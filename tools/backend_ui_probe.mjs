/**
 * Render 后端前端验收：本机 5 局 + 4 位合成玩家，验证群体对比与 AI 代理。
 * 前置：后端 8096、mock AI 8787、Chrome 9222。
 */
import { mkdirSync, writeFileSync } from 'node:fs';

const BASE_URL = process.env.PROBE_URL ?? 'http://127.0.0.1:8096/';
const DEBUG_URL = 'http://127.0.0.1:9222';
const OUT_DIR = 'screenshots';
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function main() {
  mkdirSync(OUT_DIR, { recursive: true });
  let page;
  for (let attempt = 0; attempt < 80; attempt += 1) {
    try {
      const targets = await (await fetch(`${DEBUG_URL}/json/list`)).json();
      page = targets.find((target) => target.type === 'page');
      if (page) break;
    } catch {
      // 等待 Chrome。
    }
    await sleep(300);
  }
  if (!page) throw new Error('Chrome target not found');

  const socket = new WebSocket(page.webSocketDebuggerUrl);
  await new Promise((resolve, reject) => {
    socket.onopen = resolve;
    socket.onerror = reject;
  });

  let sequence = 0;
  const pending = new Map();
  let loaded = false;
  const loadWaiters = [];
  socket.onmessage = (event) => {
    const message = JSON.parse(event.data);
    if (message.id && pending.has(message.id)) {
      pending.get(message.id)(message.result);
      pending.delete(message.id);
    }
    if (message.method === 'Page.loadEventFired') {
      loaded = true;
      while (loadWaiters.length) loadWaiters.shift()();
    }
    if (message.method === 'Runtime.exceptionThrown') {
      console.log('PAGE ERROR:', message.params?.exceptionDetails?.text);
    }
  };
  const send = (method, params = {}) =>
    new Promise((resolve) => {
      const id = ++sequence;
      pending.set(id, resolve);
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
    if (result?.exceptionDetails) {
      throw new Error(result.exceptionDetails.text ?? 'evaluate failed');
    }
    return result?.result?.value;
  };
  const clickByText = async (text, waitMs = 900) => {
    const clicked = await evaluate(`(() => {
      const nodes = [...document.querySelectorAll('[role="button"], button')];
      const target = nodes.find((node) => (node.textContent || '').includes(${JSON.stringify(text)}));
      if (!target) return false;
      target.click();
      return true;
    })()`);
    await sleep(waitMs);
    return clicked;
  };
  const clickByLabel = async (label, waitMs = 900) => {
    const clicked = await evaluate(`(() => {
      const nodes = [...document.querySelectorAll('[role="button"], [role="switch"], button')];
      const target = nodes.find((node) => node.getAttribute('aria-label') === ${JSON.stringify(label)});
      if (!target) return false;
      target.click();
      return true;
    })()`);
    await sleep(waitMs);
    return clicked;
  };
  const scrollToText = async (text) => {
    await evaluate(`(() => {
      const nodes = [...document.querySelectorAll('div, span')];
      const target = nodes.find((node) => (node.textContent || '').trim() === ${JSON.stringify(text)});
      if (target) target.scrollIntoView({ block: 'center' });
    })()`);
    await sleep(500);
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

  loaded = false;
  const loadPromise = waitForLoad();
  await send('Page.navigate', { url: BASE_URL });
  await loadPromise;
  await sleep(2200);
  await evaluate('localStorage.clear()');
  await sleep(300);

  const now = Date.now();
  const rounds = [
    {
      gameId: 'schulte',
      at: now - 60_000,
      durationMs: 30_000,
      outcome: 'passed',
      score: 30_000,
      errors: 0,
      spec: '25 数字 · 方格',
    },
    {
      gameId: 'schulte',
      at: now - 120_000,
      durationMs: 34_000,
      outcome: 'passed',
      score: 34_000,
      errors: 1,
      spec: '25 数字 · 方格',
    },
    {
      gameId: 'sudoku',
      at: now - 180_000,
      durationMs: 90_000,
      outcome: 'passed',
      score: 90_000,
      errors: 0,
      spec: '4×4',
    },
    {
      gameId: 'attention-ball',
      at: now - 240_000,
      durationMs: 25_000,
      outcome: 'passed',
      score: 14,
      errors: 0,
      spec: '14 颗球',
    },
    {
      gameId: 'value-path',
      at: now - 300_000,
      durationMs: 70_000,
      outcome: 'passed',
      score: 128,
      errors: 0,
      spec: '4×4',
    },
  ];

  loaded = false;
  const reloadPromise = waitForLoad();
  await send('Page.reload', { ignoreCache: true });
  await reloadPromise;
  await sleep(1800);
  await evaluate(
    `localStorage.setItem('qiuqi.telemetry.rounds.v1', ${JSON.stringify(JSON.stringify(rounds))})`,
  );
  await evaluate('localStorage.removeItem("qiuqi.settings.cohort.v1")');
  loaded = false;
  const reload2 = waitForLoad();
  await send('Page.reload', { ignoreCache: true });
  await reload2;
  await sleep(2200);

  console.log('open analysis:', await clickByText('AI 分析', 1200));
  await scrollToText('群体对比');
  await shot('48-backend-join');

  console.log('request share:', await clickByLabel('参与匿名共享', 500));
  console.log('confirm:', await clickByLabel('确认参与匿名共享', 500));

  let text = '';
  for (let attempt = 0; attempt < 20; attempt += 1) {
    await sleep(1000);
    text = await evaluate('document.body.innerText');
    if (text.includes('5 位参与者') && text.includes('67%')) break;
  }
  await scrollToText('群体对比');
  await shot('49-backend-cohort');
  console.log('cohort visible:', text.includes('5 位参与者'), text.includes('67%'));

  await scrollToText('AI 分析报告');
  console.log('generate AI:', await clickByText('生成 AI 报告', 500));
  await sleep(8000);
  await scrollToText('AI 分析报告');
  await shot('50-backend-ai-report');
  text = await evaluate('document.body.innerText');
  console.log('ai badge:', text.includes('AI 生成'));
  console.log('ai cohort line:', text.includes('67%'));
  console.log('playerId:', await evaluate(`localStorage.getItem('qiuqi.player.id.v1')`));

  socket.close();
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
