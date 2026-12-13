/** 用 Render CLI 创建 Web Service，DATABASE_URL 来自已在 Render 建好的 Postgres。 */
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';

const CLI = 'D:\\Develop\\ICT创新赛\\.tmp\\render-cli\\render.exe';
const env = {
  ...process.env,
  USERPROFILE: 'D:\\Develop\\ICT创新赛\\.home',
  HOME: 'D:\\Develop\\ICT创新赛\\.home',
};

const pg = JSON.parse(readFileSync('.tmp/render-pg.json', 'utf8')).data;
const connection = pg.connectionInfo?.internalConnectionString;
if (!connection) throw new Error('Postgres 没有内部连接串');

let deepseekKey = '';
try {
  deepseekKey = readFileSync('.tmp/deepseek-key.txt', 'utf8').trim();
} catch {
  deepseekKey = '';
}

const envVars = [
  ['DATABASE_URL', connection],
  ['AI_BASE_URL', 'https://api.deepseek.com/v1'],
  ['AI_MODEL', 'deepseek-chat'],
  ['EXPO_PUBLIC_API_BASE_URL', '/api'],
  ['EXPO_PUBLIC_AI_BASE_URL', '/api/ai'],
  ['EXPO_PUBLIC_AI_MODEL', 'deepseek-chat'],
  ['NODE_VERSION', '24.11.0'],
];
if (deepseekKey) envVars.push(['DEEPSEEK_API_KEY', deepseekKey]);

const args = [
  'services',
  'create',
  '--name',
  'qiuqi',
  '--type',
  'web_service',
  '--repo',
  'https://github.com/YZX210946/qiuqi-ict-game-2026',
  '--branch',
  'main',
  '--runtime',
  'node',
  '--build-command',
  'npm ci && npm run export:web',
  '--start-command',
  'node server/index.mjs',
  '--health-check-path',
  '/healthz',
  '--plan',
  'free',
  '--region',
  'singapore',
  '--auto-deploy',
  '--confirm',
  '-o',
  'json',
];
for (const [key, value] of envVars) {
  args.push('--env-var', `${key}=${value}`);
}

let output;
try {
  output = execFileSync(CLI, args, { env, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
} catch (error) {
  const stderr = String(error.stderr ?? error.message).replaceAll(connection, '***');
  const stdout = String(error.stdout ?? '').replaceAll(connection, '***');
  console.error('服务创建失败');
  console.error(stderr.slice(0, 1500));
  console.error(stdout.slice(0, 1500));
  process.exit(1);
}

writeFileSync('.tmp/render-service.json', output);
let data;
try {
  data = JSON.parse(output);
} catch {
  console.log(output.slice(0, 1500));
  process.exit(1);
}
const service = data.data ?? data;
console.log(
  JSON.stringify(
    {
      id: service.id,
      name: service.name,
      type: service.type,
      url: service.serviceDetails?.url ?? service.url,
      dashboardUrl: service.dashboardUrl,
      suspended: service.suspended,
      autoDeploy: service.autoDeploy,
    },
    null,
    2,
  ),
);
