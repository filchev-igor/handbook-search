import { sql } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/node-postgres';
import pg from 'pg';

import * as relations from './relations';
import * as schema from './schema';

// Time limits for every query of the pool: waiting for a free connection, then for the answer.
const CONNECTION_TIMEOUT_MS = 2_000;
const QUERY_TIMEOUT_MS = 10_000;
const MAX_CONNECTIONS = 10;

export type DatabaseConnection = ReturnType<typeof createDatabaseConnection>;

export const createDatabaseConnection = (databaseUrl: string) => {
  const pool = new pg.Pool({
    connectionString: databaseUrl,
    connectionTimeoutMillis: CONNECTION_TIMEOUT_MS,
    query_timeout: QUERY_TIMEOUT_MS,
    max: MAX_CONNECTIONS
  });
  const database = drizzle({ client: pool, schema: { ...schema, ...relations } });

  /** Resolves when the database answers `SELECT 1`; throws when it is down or too slow. */
  const ping = async () => {
    await database.execute(sql`SELECT 1`);
  };

  const close = async () => {
    await pool.end();
  };

  return { database, ping, close };
};
