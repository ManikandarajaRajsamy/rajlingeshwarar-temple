// Tries a backup file on a throwaway database:  node test/import-file.mjs path/to/temple-backup.json
import { spawn } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { startPostgres } from '../scripts/postgres.mjs';

const file = readFileSync(process.argv[2], 'utf8');
const dir = mkdtempSync(join(tmpdir(), 'temple-import-'));
const { pg, url } = await startPostgres(join(dir, 'db'), 5478);
const env = { ...process.env, DATABASE_URL: url, JWT_SECRET: 'test-secret-that-is-long-enough-0123456789', FOUNDER_PASSWORD: 'founder-pass-123', PORT: '3978' };
const api = spawn(process.execPath, ['dist/main.js'], { env, stdio: ['ignore', 'ignore', 'inherit'] });
const base = 'http://localhost:3978/api';
for (let i = 0; i < 100; i++) { try { if ((await fetch(base + '/health')).ok) break; } catch {} await new Promise(r => setTimeout(r, 200)); }
const json = async (path, init) => (await fetch(base + path, init)).json();
const { token } = await json('/auth/login', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ username: 'founder', password: 'founder-pass-123' }) });
console.log('import', await json('/import', { method: 'POST', headers: { 'content-type': 'application/json', authorization: `Bearer ${token}` }, body: file }));
console.log('funds', (await json('/funds', { headers: { authorization: `Bearer ${token}` } })).map(f => `${f.nameEn} ${f.balance}`).join(', '));
api.kill(); await pg.stop(); rmSync(dir, { recursive: true, force: true, maxRetries: 10, retryDelay: 300 }); process.exit(0);
