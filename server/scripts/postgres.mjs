// A real PostgreSQL for development and tests, installed with npm: nothing to set up on the computer.
import EmbeddedPostgres from 'embedded-postgres';
import { existsSync } from 'node:fs';
import { join } from 'node:path';

export async function startPostgres(dir, port) {
  const pg = new EmbeddedPostgres({ databaseDir: dir, user: 'temple', password: 'temple', port, persistent: true, initdbFlags: ['--encoding=UTF8'], onLog: () => {} });
  if (!existsSync(join(dir, 'PG_VERSION'))) {
    await pg.initialise();
    await pg.start();
    await pg.createDatabase('temple');
  } else await pg.start();
  return { pg, url: `postgres://temple:temple@localhost:${port}/temple` };
}
