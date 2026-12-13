/** 截取当前 Chrome 页面（可先滚动到指定文字）。 */
import { writeFileSync } from 'node:fs';

const file = process.argv[2] ?? 'screenshots/live.png';
const scrollText = process.argv[3];
const targets = await (await fetch('http://127.0.0.1:9222/json/list')).json();
const page = targets.find((target) => target.type === 'page');
if (!page) throw new Error('no page');
const socket = new WebSocket(page.webSocketDebuggerUrl);
await new Promise((resolve, reject) => {
  socket.onopen = resolve;
  socket.onerror = reject;
});
let sequence = 0;
const pending = new Map();
socket.onmessage = (event) => {
  const message = JSON.parse(event.data);
  if (message.id && pending.has(message.id)) {
    pending.get(message.id)(message.result);
    pending.delete(message.id);
  }
};
const send = (method, params = {}) =>
  new Promise((resolve) => {
    const id = ++sequence;
    pending.set(id, resolve);
    socket.send(JSON.stringify({ id, method, params }));
  });

if (scrollText) {
  await send('Runtime.evaluate', {
    expression: `(() => {
      const nodes = [...document.querySelectorAll('div, span')];
      const target = nodes.find((node) => (node.textContent || '').trim() === ${JSON.stringify(scrollText)});
      if (target) target.scrollIntoView({ block: 'start' });
      return !!target;
    })()`,
    returnByValue: true,
  });
  await new Promise((resolve) => setTimeout(resolve, 700));
}

const { data } = await send('Page.captureScreenshot', { format: 'png', fromSurface: true });
writeFileSync(file, Buffer.from(data, 'base64'));
console.log(`saved ${file}`);
socket.close();
