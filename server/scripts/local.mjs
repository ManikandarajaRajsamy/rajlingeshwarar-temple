// The whole app on this computer, nothing online:  npm run local   (from the server folder)
// Database on 5433, API on 4318, website on http://localhost:4200
import { execSync, spawn } from 'node:child_process';
import { createServer } from 'node:http';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { dirname, extname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { startPostgres } from './postgres.mjs';

const server = join(dirname(fileURLToPath(import.meta.url)), '..'), app = join(server, '..');
process.chdir(server);
// another program on one of these ports would answer instead of this app
for (const port of [4318, 4200]) await new Promise((ok, no) => {
  const probe = createServer().once('error', () => no(new Error(`Port ${port} is already in use. Close that program and try again.`))).listen(port, () => probe.close(ok));
});
execSync('npm run build', { stdio: 'inherit' });
execSync('npx ng build --output-path server/data/local-site', { cwd: app, stdio: 'inherit' });

const { pg, url } = await startPostgres('.pgdata', 5433);
const password = 'local123'; // only for this computer
const env = { ...process.env, DATABASE_URL: url, JWT_SECRET: 'local-only-secret-not-used-anywhere-else-000', FOUNDER_PASSWORD: password, ADMIN_PASSWORD: password,
  PORT: '4318', CORS_ORIGINS: 'http://localhost:4200', PUBLIC_URL: 'http://localhost:4318', FILES_DIR: join(server, 'data/files'), S3_BUCKET: '' };
const api = spawn(process.execPath, ['dist/main.js'], { env, stdio: ['ignore', 'ignore', 'inherit'] });
const call = (path, init) => fetch('http://localhost:4318/api' + path, init);
for (let i = 0; i < 100; i++) { try { if ((await call('/health')).ok) break; } catch {} await new Promise(r => setTimeout(r, 200)); }

// a new local database starts with the same data as the live site did: no donors
const login = await call('/auth/login', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ username: 'founder', password }) });
if (login.ok) {
  const headers = { 'content-type': 'application/json', authorization: `Bearer ${(await login.json()).token}` };
  if (!(await (await call('/state', { headers })).json()).events?.length) await call('/import', { method: 'POST', headers, body: readFileSync('deploy/seed.json') });
}

const site = join(server, 'data/local-site/browser');
const types = { '.js': 'text/javascript', '.css': 'text/css', '.html': 'text/html', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.ico': 'image/x-icon', '.woff2': 'font/woff2' };
createServer((req, res) => {
  const path = decodeURIComponent(req.url.split('?')[0]);
  if (path === '/config.json') { res.writeHead(200, { 'content-type': types['.json'] }); return res.end('{"apiUrl":"http://localhost:4318/api"}'); }
  let file = join(site, path);
  if (!file.startsWith(site) || !existsSync(file) || statSync(file).isDirectory()) file = join(site, 'index.html');
  res.writeHead(200, { 'content-type': types[extname(file)] ?? 'application/octet-stream' });
  res.end(readFileSync(file));
}).listen(4200, () => console.log(`\nREADY  website http://localhost:4200\n       admin   http://localhost:4200/admin   (founder / ${password})\nPress Ctrl+C to stop.`));
for (const signal of ['SIGINT', 'SIGTERM']) process.on(signal, async () => { api.kill(); await pg.stop(); process.exit(0); });
