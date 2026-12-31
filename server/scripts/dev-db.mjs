import { startPostgres } from './postgres.mjs';

const { pg, url } = await startPostgres('.pgdata', 5433);
console.log(`PostgreSQL is running. DATABASE_URL=${url}\nPress Ctrl+C to stop.`);
for (const signal of ['SIGINT', 'SIGTERM']) process.on(signal, async () => { await pg.stop(); process.exit(0); });
