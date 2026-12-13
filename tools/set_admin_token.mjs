/** 设置 Render 的 ADMIN_TOKEN 并部署最新提交。 */
import { readFileSync } from 'node:fs';
import { renderApi } from './render_api.mjs';

const SERVICE = 'srv-dcf6kjo473hc739kinv0';
const token = readFileSync('.tmp/admin-token.txt', 'utf8').trim();
if (!token) throw new Error('admin token 为空');

const updated = await renderApi(`/services/${SERVICE}/env-vars/ADMIN_TOKEN`, {
  method: 'PUT',
  body: JSON.stringify({ value: token }),
});
console.log('env update:', updated.status);
if (updated.status >= 300) {
  console.error(JSON.stringify(updated.data).slice(0, 400));
  process.exit(1);
}

const created = await renderApi(`/services/${SERVICE}/deploys`, {
  method: 'POST',
  body: JSON.stringify({ clearCache: 'do_not_clear' }),
});
const deploy = created.data?.deploy ?? created.data;
console.log('deploy:', created.status, deploy?.id, deploy?.status);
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
