import { type SQL, sql } from 'drizzle-orm';
import { afterAll, describe, expect, it } from 'vitest';

import { createDatabaseConnection } from './client';
import { findTestDatabaseUrl } from './test-database';

// "insufficient_privilege" of PostgreSQL.
const ACCESS_DENIED = '42501';
const KEY = 'c'.repeat(64);

const testDatabaseUrl = findTestDatabaseUrl(process.env);

// The rights from db/migrations/afterMigrate__reader_role.sql. Both APIs use this role in production.
describe.skipIf(!testDatabaseUrl)('handbook_reader', () => {
  const connectionUrl = testDatabaseUrl ?? '';
  const connection = createDatabaseConnection(connectionUrl);

  /** Runs the statements with the rights of the role and takes everything back at the end. */
  const runAsReader = async (...statements: SQL[]) => {
    const rollback = new Error('rollback');

    const runStatements = async (transaction: Pick<typeof connection.database, 'execute'>) => {
      await transaction.execute(sql`SET LOCAL ROLE handbook_reader`);

      for (const statement of statements) {
        await transaction.execute(statement);
      }

      throw rollback;
    };

    try {
      await connection.database.transaction(runStatements);
    } catch (error) {
      if (error !== rollback) {
        throw error;
      }
    }
  };

  afterAll(async () => {
    await connection.close();
  });

  it('reads the handbook', async () => {
    const reading = runAsReader(sql`SELECT * FROM documents LIMIT 1`, sql`SELECT * FROM chunks LIMIT 1`);

    await expect(reading).resolves.toBeUndefined();
  });

  it('reads, writes, replaces and cleans the cached answers', async () => {
    const caching = runAsReader(
      sql`INSERT INTO answer_cache VALUES (${KEY}, 'Yes.', true, '[]', now())`,
      sql`UPDATE answer_cache SET answer = 'No.' WHERE cache_key = ${KEY}`,
      sql`SELECT * FROM answer_cache WHERE cache_key = ${KEY}`,
      sql`DELETE FROM answer_cache WHERE expires_at <= now()`
    );

    await expect(caching).resolves.toBeUndefined();
  });

  it.each([
    { action: 'add a page', statement: sql`INSERT INTO documents (source_path) VALUES ('a')` },
    { action: 'change a page', statement: sql`UPDATE documents SET title = 'a'` },
    { action: 'delete pages', statement: sql`DELETE FROM documents` },
    { action: 'change the vectors', statement: sql`UPDATE chunks SET embedding = NULL, embedding_model = NULL` },
    { action: 'delete chunks', statement: sql`DELETE FROM chunks` },
    { action: 'read the history of Flyway', statement: sql`SELECT * FROM flyway_schema_history` },
    { action: 'create a table', statement: sql`CREATE TABLE reader_table (id integer)` },
    { action: 'give itself a right', statement: sql`CREATE ROLE other_role` }
  ])('may not $action', async ({ statement }) => {
    await expect(runAsReader(statement)).rejects.toMatchObject({ cause: { code: ACCESS_DENIED } });
  });
});
