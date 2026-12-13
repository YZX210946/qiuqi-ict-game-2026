/**
 * 使用 Chrome DevTools Protocol 对 Web 导出做多页面截图验收。
 * 仅用于开发验收：先启动 dist 静态服务器，再以远程调试端口启动 Chrome。
 */
import { mkdirSync, writeFileSync } from 'node:fs';

const BASE_URL = 'http://127.0.0.1:8090';
const DEBUG_URL = 'http://127.0.0.1:9222';
const OUT_DIR = 'screenshots';

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function waitForTarget() {
  for (let attempt = 0; attempt < 60; attempt += 1) {
    try {
      const response = await fetch(`${DEBUG_URL}/json/list`);
      const targets = await response.json();
      const page = targets.find((target) => target.type === 'page');
      if (page) return page;
    } catch {
      // Chrome 还没就绪，继续等。
    }
    await sleep(300);
  }
  throw new Error('Chrome debugging target not found');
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

  const evaluate = async (expression) => {
    const result = await send('Runtime.evaluate', {
      expression,
      returnByValue: true,
      awaitPromise: true,
    });
    return result.result?.value;
  };

  const readPromptColor = () =>
    evaluate(`(() => {
      const colors = ['红', '橙', '黄', '绿', '蓝', '紫'];
      const nodes = [...document.querySelectorAll('div, span')];
      const el = nodes.find((node) => {
        const text = (node.textContent || '').trim();
        return colors.includes(text) && node.children.length === 0 &&
          parseFloat(getComputedStyle(node).fontSize) > 80;
      });
      return el ? el.textContent.trim() : null;
    })()`);

  const clickByText = async (text, sleepMs = 800) => {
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

  const clickByLabel = async (label, sleepMs = 800) => {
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

  const shot = async (name) => {
    const { data } = await send('Page.captureScreenshot', { format: 'png', fromSurface: true });
    writeFileSync(`${OUT_DIR}/${name}.png`, Buffer.from(data, 'base64'));
    console.log(`saved ${name}.png`);
  };

  const loadPromise = waitForLoad();
  await send('Page.navigate', { url: BASE_URL });
  await loadPromise;
  await sleep(2600);
  await shot('01-home');

  console.log('click color game:', await clickByText('颜色反应'));
  await sleep(900);
  await shot('02-color-match');

  const promptColor = await readPromptColor();
  console.log('prompt color:', promptColor);
  if (promptColor) {
    const target = await evaluate(`(() => {
      const el = [...document.querySelectorAll('[role="button"]')].find(
        (node) => node.getAttribute('aria-label') === ${JSON.stringify(`${promptColor}色按钮`)},
      );
      if (!el) return null;
      const rect = el.getBoundingClientRect();
      return { x: rect.x + rect.width / 2, y: rect.y + rect.height / 2 };
    })()`);
    console.log('correct button:', target);
    if (target) {
      await send('Input.dispatchMouseEvent', {
        type: 'mousePressed',
        x: target.x,
        y: target.y,
        button: 'left',
        clickCount: 1,
      });
      await sleep(120);
      await shot('02d-button-pressed');
      await send('Input.dispatchMouseEvent', {
        type: 'mouseReleased',
        x: target.x,
        y: target.y,
        button: 'left',
        clickCount: 1,
      });
      await sleep(60);
      await shot('02c-color-correct');
      await sleep(900);
      await shot('02b-color-level2');
      console.log(
        'color record:',
        await evaluate(`localStorage.getItem('qiuqi.record.color.v1')`),
      );
    }
  }

  // 继续答对，直到第 10 关通关，截取结算页。
  for (let round = 2; round <= 10; round += 1) {
    const nextPrompt = await readPromptColor();
    if (!nextPrompt) break;
    await clickByLabel(`${nextPrompt}色按钮`, 650);
  }
  await sleep(700);
  await shot('02e-color-complete');
  console.log(
    'color record after 10 levels:',
    await evaluate(`localStorage.getItem('qiuqi.record.color.v1')`),
  );

  console.log('back:', await clickByLabel('返回'));
  await sleep(500);

  console.log('click puzzle:', await clickByText('华容道拼图'));
  await sleep(1200);
  await shot('03-puzzle');

  const blank = await evaluate(`(() => {
    const el = [...document.querySelectorAll('div')].find((node) => {
      const style = getComputedStyle(node);
      return style.borderStyle === 'dashed' && parseFloat(style.width) > 50;
    });
    if (!el) return null;
    const rect = el.getBoundingClientRect();
    return { x: rect.x, y: rect.y, w: rect.width, h: rect.height };
  })()`);
  console.log('blank slot:', blank);
  if (blank) {
    const targetX = blank.x + blank.w / 2 + (blank.x + blank.w + blank.w < 380 ? blank.w : -blank.w);
    const targetY = blank.y + blank.h / 2;
    const moved = await evaluate(`(() => {
      const el = document.elementFromPoint(${targetX}, ${targetY});
      if (!el) return false;
      el.click();
      return true;
    })()`);
    console.log('slide tile:', moved);
    await sleep(800);
    await shot('03b-puzzle-moved');
  }

  console.log('preview:', await clickByText('预览'));
  await sleep(500);
  await shot('04-puzzle-preview');

  console.log('close preview:', await clickByText('预览'));
  console.log('numbers:', await clickByText('数字'));
  await sleep(500);
  await shot('04b-puzzle-numbers');

  console.log('back:', await clickByLabel('返回'));
  await sleep(500);
  console.log('click more:', await clickByText('更多小游戏'));
  await sleep(600);
  await shot('05-more');

  console.log('back:', await clickByLabel('返回'));
  await sleep(500);
  console.log('click about:', await clickByText('关于'));
  await sleep(600);
  await shot('06-about');

  const scrolled = await evaluate(`(() => {
    const nodes = [...document.querySelectorAll('div')];
    const scrollers = nodes
      .filter((node) => node.scrollHeight > node.clientHeight + 40)
      .filter((node) => ['auto', 'scroll'].includes(getComputedStyle(node).overflowY));
    if (!scrollers.length) return false;
    scrollers.sort((a, b) => b.scrollHeight - a.scrollHeight);
    scrollers[0].scrollTop = scrollers[0].scrollHeight;
    return true;
  })()`);
  console.log('scroll about:', scrolled);
  await sleep(500);
  await shot('06b-about-settings');

  console.log('sound before:', await evaluate(`localStorage.getItem('qiuqi.settings.sound.v1')`));
  console.log('toggle sound:', await clickByLabel('声音'));
  await sleep(400);
  await shot('06c-about-sound-off');
  console.log('sound after:', await evaluate(`localStorage.getItem('qiuqi.settings.sound.v1')`));

  socket.close();
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
