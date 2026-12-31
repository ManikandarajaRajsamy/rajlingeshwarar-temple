import { Global, Injectable, Module, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { Pool, PoolClient, QueryResultRow, types } from 'pg';
import { config } from '../config';

types.setTypeParser(1700, Number); // numeric: amounts stay well inside what a number holds exactly
types.setTypeParser(1082, v => v); // date: keep "YYYY-MM-DD", no time zone shifting

export type Query = <T extends QueryResultRow = any>(sql: string, params?: unknown[]) => Promise<T[]>;

@Injectable()
export class Db implements OnModuleInit, OnModuleDestroy {
  private readonly pool = new Pool({ connectionString: config().databaseUrl, max: 8 });

  query: Query = async <T extends QueryResultRow = any>(sql: string, params: unknown[] = []) =>
    (await this.pool.query<T>(sql, params)).rows;

  /** Runs the work in one transaction: all of it is saved, or none. */
  async tx<T>(work: (query: Query) => Promise<T>): Promise<T> {
    const client: PoolClient = await this.pool.connect();
    const query: Query = async <R extends QueryResultRow = any>(sql: string, params: unknown[] = []) => (await client.query<R>(sql, params)).rows;
    try {
      await client.query('begin');
      const result = await work(query);
      await client.query('commit');
      return result;
    } catch (error) {
      await client.query('rollback');
      throw error;
    } finally { client.release(); }
  }

  /** Applies the files in migrations/ that this database has not had yet. */
  async onModuleInit(): Promise<void> {
    const dir = join(__dirname, '../../migrations');
    await this.tx(async query => {
      await query('select pg_advisory_xact_lock(1)');
      await query('create table if not exists migrations (name text primary key)');
      const done = new Set((await query<{ name: string }>('select name from migrations')).map(r => r.name));
      for (const name of readdirSync(dir).filter(f => f.endsWith('.sql')).sort()) {
        if (done.has(name)) continue;
        await query(readFileSync(join(dir, name), 'utf8'));
        await query('insert into migrations values ($1)', [name]);
      }
    });
  }

  async onModuleDestroy(): Promise<void> { await this.pool.end(); }
}

@Global()
@Module({ providers: [Db], exports: [Db] })
export class DbModule {}
