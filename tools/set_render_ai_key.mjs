/** 把 DeepSeek Key 写入 Render 服务环境变量并触发部署；不打印 Key。 */
import { readFileSync } from 'node:fs';
import { renderApi } from './render_api.mjs';

const SERVICE = 'srv-dcf6kjo473hc739kinv0';
const key = readFileSync('.tmp/deepseek-key.txt', 'utf8').trim();
if (!key) throw new Error('Key 文件为空');
if (!/^sk-[A-Za-z0-9_-]{16,}$/.test(key)) {
  console.warn(`Key 格式看起来不寻常（长度 ${key.length}），仍继续设置。`);
}

const updated = await renderApi(`/services/${SERVICE}/env-vars/DEEPSEEK_API_KEY`, {
  method: 'PUT',
  body: JSON.stringify({ value: key }),
});
console.log('env update:', updated.status);
if (updated.status >= 300) {
  console.error(JSON.stringify(updated.data).slice(0, 500));
  process.exit(1);
}

const created = await renderApi(`/services/${SERVICE}/deploys`, {
  method: 'POST',
  body: JSON.stringify({ clearCache: 'do_not_clear' }),
});
const deploy = created.data?.deploy ?? created.data;
console.log('deploy create:', created.status, deploy?.id, deploy?.status);
if (created.status >= 300 || !deploy?.id) process.exit(1);

for (let attempt = 0; attempt < 60; attempt += 1) {
  await new Promise((resolve) => setTimeout(resolve, 10_000));
  const current = await renderApi(`/services/${SERVICE}/deploys/${deploy.id}`);
  const status = (current.data?.deploy ?? current.data)?.status;
  console.log(new Date().toISOString(), status);
  if (status === 'live') break;
  if (['build_failed', 'canceled', 'deactivated'].includes(status)) {
    process.exitCode = 1;
    break;
  }
}
