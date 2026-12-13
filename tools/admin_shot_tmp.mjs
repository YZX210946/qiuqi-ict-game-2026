import { readFileSync, writeFileSync } from 'node:fs';

const token = readFileSync('.tmp/admin-token.txt', 'utf8').trim();
const targets = await (await fetch('http://127.0.0.1:9222/json/list')).json();
const page = targets.find((target) => target.type === 'page');
if (!page) throw new Error('no page');
const socket = new WebSocket(page.webSocketDebuggerUrl);
await new Promise((resolve, reject) => { socket.onopen = resolve; socket.onerror = reject; });
let id = 0;
const pending = new Map();
socket.onmessage = (event) => {
  const message = JSON.parse(event.data);
  if (message.id && pending.has(message.id)) { pending.get(message.id)(message.result); pending.delete(message.id); }
};
const send = (method, params = {}) => new Promise((resolve) => {
  const current = ++id; pending.set(current, resolve);
  socket.send(JSON.stringify({ id: current, method, params }));
});

await send('Page.enable');
await send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 1600, deviceScaleFactor: 1, mobile: false });
await send('Page.navigate', { url: 'https://qiuqi.onrender.com/admin' });
await new Promise((resolve) => setTimeout(resolve, 2500));
await send('Runtime.evaluate', {
  expression: `(() => {
    const input = document.querySelector('#token-input');
    const form = document.querySelector('#token-form');
    input.value = ${JSON.stringify(token)};
    input.dispatchEvent(new Event('input', { bubbles: true }));
    form.requestSubmit();
    return true;
  })()`,
  returnByValue: true,
});
for (let attempt = 0; attempt < 30; attempt += 1) {
  await new Promise((resolve) => setTimeout(resolve, 1000));
  const state = await send('Runtime.evaluate', {
    expression: `!document.querySelector('#dashboard').classList.contains('hidden')`,
    returnByValue: true,
  });
  if (state.result?.value) break;
}
await new Promise((resolve) => setTimeout(resolve, 600));
const metrics = await send('Page.getLayoutMetrics');
const height = Math.min(4200, Math.ceil(metrics.cssContentSize?.height ?? 1600));
await send('Emulation.setDeviceMetricsOverride', { width: 1280, height, deviceScaleFactor: 1, mobile: false });
const { data } = await send('Page.captureScreenshot', { format: 'png', fromSurface: true, captureBeyondViewport: true });
writeFileSync('screenshots/53-author-dashboard-specs.png', Buffer.from(data, 'base64'));
console.log('saved screenshots/53-author-dashboard-specs.png', height);
socket.close();
