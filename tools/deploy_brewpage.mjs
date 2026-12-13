/**
 * 把 dist/ 原地更新到已有的 BrewPage 站点。
 *
 * 用法：
 *   npm run export:web
 *   node tools/deploy_brewpage.mjs [dist 目录]
 *
 * 凭据从 release/brewpage-deploy.json 读取（namespace / id / ownerToken）。
 * 接口：PUT https://brewpage.app/api/sites/{ns}/{id}
 * 用重复的 files + paths 字段上传，替换站点全部文件。
 */
import { readFile, readdir, writeFile } from 'node:fs/promises';
import { extname, join } from 'node:path';

const META_PATH = 'release/brewpage-deploy.json';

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

async function collectFiles(directory, prefix = '') {
  const entries = await readdir(directory, { withFileTypes: true });
  const files = [];
  for (const entry of entries) {
    if (entry.name.startsWith('.')) continue;
    const absolute = join(directory, entry.name);
    const relative = prefix ? `${prefix}/${entry.name}` : entry.name;
    if (entry.isDirectory()) {
      files.push(...(await collectFiles(absolute, relative)));
    } else if (entry.isFile()) {
      files.push({ absolute, relative });
    }
  }
  return files;
}

async function main() {
  const meta = JSON.parse(await readFile(META_PATH, 'utf8'));
  if (!meta.namespace || !meta.id || !meta.ownerToken) {
    throw new Error('release/brewpage-deploy.json 缺少 namespace / id / ownerToken');
  }

  const distDir = process.argv[2] ?? 'dist';
  const files = await collectFiles(distDir);
  if (!files.some((file) => file.relative === 'index.html')) {
    throw new Error(`${distDir} 里没有 index.html，先运行 npm run export:web`);
  }

  const form = new FormData();
  let total = 0;
  for (const file of files) {
    const bytes = await readFile(file.absolute);
    total += bytes.length;
    const type = MIME[extname(file.relative)] ?? 'application/octet-stream';
    form.append('files', new Blob([bytes], { type }), file.relative);
    form.append('paths', file.relative);
  }
  console.log(
    `上传 ${files.length} 个文件（${(total / 1024).toFixed(0)} KB）到 ${meta.namespace}/${meta.id}…`,
  );

  const response = await fetch(
    `https://brewpage.app/api/sites/${encodeURIComponent(meta.namespace)}/${encodeURIComponent(meta.id)}`,
    {
      method: 'PUT',
      headers: { 'X-Owner-Token': meta.ownerToken },
      body: form,
    },
  );
  const text = await response.text();
  console.log(`HTTP ${response.status} ${response.statusText}`);
  console.log(text.slice(0, 1200));
  if (!response.ok) throw new Error('BrewPage 更新失败');

  let data = {};
  try {
    data = JSON.parse(text);
  } catch {
    // 响应不是 JSON 时继续用旧链接验证。
  }

  const link = (data.link ?? meta.link ?? '').replace(/\/?$/, '/');
  if (!link) throw new Error('响应里没有可验证的 link');

  // 验证首页和最新 JS 包确实生效。
  const home = await fetch(link, { cache: 'no-store' });
  const html = await home.text();
  const match = html.match(/(?:src|href)="([^"]*index-[^"]+\.js)"/);
  let bundleOk = false;
  let bundleSize = 0;
  if (match) {
    const bundleUrl = new URL(match[1], link).toString();
    const bundle = await fetch(bundleUrl, { cache: 'no-store' });
    const code = await bundle.text();
    bundleSize = code.length;
    bundleOk = bundle.ok && code.includes('qiuqi.telemetry') && code.includes('AI \\u5206\\u6790');
  }

  console.log(`首页 HTTP ${home.status}，字节 ${html.length}`);
  console.log(`JS 包 ${bundleOk ? '已更新且包含 AI 分析代码' : '校验失败'}（${bundleSize} 字节）`);

  const next = {
    ...meta,
    link,
    fileCount: Number(data.fileCount) || files.length,
    sizeBytes: Number(data.totalSizeBytes) || total,
    deployedAt: new Date().toISOString(),
  };
  await writeFile(META_PATH, `${JSON.stringify(next, null, 2)}\n`);
  console.log(`已更新 ${META_PATH}`);
  if (!bundleOk) throw new Error('部署后校验失败，请检查站点内容');
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
