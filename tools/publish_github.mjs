/**
 * 用 GitHub API 创建公开仓库并写入当前 git 跟踪的文件。
 * 不走 git push（本机到 github.com 的 443 被重置），改用 Git Data API。
 */
import { execFileSync } from 'node:child_process';
import { readFile } from 'node:fs/promises';

function readCredential() {
  const output = execFileSync('git', ['credential', 'fill'], {
    input: 'protocol=https\nhost=github.com\n\n',
    encoding: 'utf8',
  });
  const values = new Map(
    output
      .split(/\r?\n/)
      .filter(Boolean)
      .map((line) => {
        const index = line.indexOf('=');
        return [line.slice(0, index), line.slice(index + 1)];
      }),
  );
  const username = values.get('username');
  const token = values.get('password');
  if (!username || !token) throw new Error('没有找到 GitHub 凭据');
  return { username, token };
}

const { token } = readCredential();

async function github(path, init = {}) {
  const response = await fetch(`https://api.github.com${path}`, {
    ...init,
    headers: {
      Accept: 'application/vnd.github+json',
      Authorization: `token ${token}`,
      'User-Agent': 'qiuqi-deploy',
      'X-GitHub-Api-Version': '2022-11-28',
      ...(init.headers ?? {}),
    },
  });
  const text = await response.text();
  let data = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = text;
  }
  return { status: response.status, data };
}

async function mapLimit(items, limit, worker) {
  const results = new Array(items.length);
  let cursor = 0;
  async function run() {
    while (cursor < items.length) {
      const index = cursor;
      cursor += 1;
      results[index] = await worker(items[index], index);
    }
  }
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, run));
  return results;
}

const me = await github('/user');
if (me.status !== 200) throw new Error(`GitHub 登录失败：${me.status}`);
const login = me.data.login;

const repoName = `qiuqi-ict-game-${new Date().getFullYear()}`;
let repo = await github(`/repos/${login}/${repoName}`);
if (repo.status === 404) {
  const created = await github('/user/repos', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      name: repoName,
      description: '求其 · 极简解压小游戏集（含 AI 分析与 Render 后端）',
      private: false,
      has_issues: false,
      has_wiki: false,
      auto_init: false,
    }),
  });
  if (created.status !== 201) {
    throw new Error(`创建仓库失败：${created.status} ${JSON.stringify(created.data).slice(0, 300)}`);
  }
  repo = created;
} else if (repo.status !== 200) {
  throw new Error(`读取仓库失败：${repo.status}`);
}

const owner = repo.data.owner.login;
const repoFull = repo.data.full_name;
console.log(`仓库：${repo.data.html_url}`);

// GitHub 的 Git Data API 在空仓库上会返回 409；先用 Contents API 建一个初始提交。
let existingRef = await github(`/repos/${repoFull}/git/ref/heads/main`);
if (existingRef.status === 404) {
  const init = await github(`/repos/${repoFull}/contents/.init`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      message: 'init',
      content: Buffer.from('qiuqi init').toString('base64'),
    }),
  });
  if (init.status !== 201) {
    throw new Error(`初始化仓库失败：${init.status} ${JSON.stringify(init.data).slice(0, 300)}`);
  }
  existingRef = await github(`/repos/${repoFull}/git/ref/heads/main`);
}
if (existingRef.status !== 200) {
  throw new Error(`读取默认分支失败：${existingRef.status}`);
}
const parent = existingRef.data.object.sha;

// git ls-files -s -z: mode SP sha SP stage TAB path NUL
const raw = execFileSync('git', ['ls-files', '-s', '-z'], {
  encoding: 'buffer',
  maxBuffer: 64 * 1024 * 1024,
});
const entries = [];
for (const record of raw.toString('utf8').split('\0')) {
  if (!record) continue;
  const tab = record.indexOf('\t');
  if (tab < 0) continue;
  const [mode] = record.slice(0, tab).split(' ');
  entries.push({ mode: mode || '100644', path: record.slice(tab + 1) });
}
console.log(`准备上传 ${entries.length} 个文件`);

const blobs = await mapLimit(entries, 8, async (entry) => {
  const content = await readFile(entry.path);
  const result = await github(`/repos/${repoFull}/git/blobs`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ content: content.toString('base64'), encoding: 'base64' }),
  });
  if (result.status !== 201) {
    throw new Error(`blob 失败 ${entry.path}: ${result.status}`);
  }
  return { ...entry, sha: result.data.sha };
});

const tree = await github(`/repos/${repoFull}/git/trees`, {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({
    tree: blobs.map((blob) => ({
      path: blob.path,
      mode: blob.mode,
      type: 'blob',
      sha: blob.sha,
    })),
  }),
});
if (tree.status !== 201) {
  throw new Error(`tree 失败：${tree.status} ${JSON.stringify(tree.data).slice(0, 300)}`);
}

const commit = await github(`/repos/${repoFull}/git/commits`, {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({
    message: 'feat: add AI analysis, anonymous cohort and Render backend',
    tree: tree.data.sha,
    parents: parent ? [parent] : [],
    author: {
      name: me.data.name || login,
      email: me.data.email || `${login}@users.noreply.github.com`,
    },
    committer: {
      name: me.data.name || login,
      email: me.data.email || `${login}@users.noreply.github.com`,
    },
  }),
});
if (commit.status !== 201) {
  throw new Error(`commit 失败：${commit.status} ${JSON.stringify(commit.data).slice(0, 300)}`);
}

if (parent) {
  const updated = await github(`/repos/${repoFull}/git/refs/heads/main`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ sha: commit.data.sha, force: false }),
  });
  if (updated.status !== 200) throw new Error(`更新分支失败：${updated.status}`);
} else {
  const createdRef = await github(`/repos/${repoFull}/git/refs`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ ref: 'refs/heads/main', sha: commit.data.sha }),
  });
  if (createdRef.status !== 201) {
    throw new Error(`创建分支失败：${createdRef.status} ${JSON.stringify(createdRef.data).slice(0, 300)}`);
  }
  await github(`/repos/${repoFull}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ default_branch: 'main' }),
  });
}

console.log('提交完成');
console.log(`COMMIT=${commit.data.sha}`);
console.log(`REPO=${repo.data.html_url}`);
console.log(`CLONE=${repo.data.clone_url}`);
