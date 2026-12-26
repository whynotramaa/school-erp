import { drizzle } from 'drizzle-orm/node-postgres';
import { Pool } from 'pg';
import { logEvent } from '@/shared/log';
import * as schema from './schema';

const createPool = () => {
  const pool = new Pool({ connectionString: process.env.DATABASE_URL, max: 10, idleTimeoutMillis: 30_000 });
  pool.on('error', () => logEvent('database.idle_connection_lost'));
  return pool;
};

const shared = globalThis as typeof globalThis & { databasePool?: Pool };

export const pool = (shared.databasePool ??= createPool());

export const db = drizzle(pool, { schema });

export type Db = typeof db;
export type Tx = Parameters<Parameters<Db['transaction']>[0]>[0];
export type Executor = Db | Tx;
