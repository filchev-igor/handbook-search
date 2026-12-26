import { eq } from 'drizzle-orm';
import { afterAll, afterEach, describe, expect, it } from 'vitest';

import { createDatabaseConnection } from './client';
import { chunks, documents } from './schema';
import { findTestDatabaseUrl } from './test-database';

const testDatabaseUrl = findTestDatabaseUrl(process.env);

const createDocument = () => {
  return {
    sourcePath: 'handbook/support/_index.md',
    url: 'https://handbook.gitlab.com/handbook/support/',
    title: 'Support',
    contentHash: 'hash-1'
  };
};

describe.skipIf(!testDatabaseUrl)('documents and chunks', () => {
  // The pool connects on the first query, so an empty URL of a skipped run opens nothing.
  const connectionUrl = testDatabaseUrl ?? '';
  const connection = createDatabaseConnection(connectionUrl);
  const { database } = connection;

  const insertDocument = async () => {
    const [document] = await database.insert(documents).values(createDocument()).returning({ id: documents.id });

    if (!document) {
      throw new Error('The insert returned no row');
    }

    return document.id;
  };

  afterEach(async () => {
    await database.delete(documents);
  });

  afterAll(async () => {
    await connection.close();
  });

  it('deletes the chunks together with their document', async () => {
    const documentId = await insertDocument();

    await database.insert(chunks).values([
      { documentId, position: 0, headingPath: 'Support', content: 'Introduction' },
      { documentId, position: 1, headingPath: 'Support > Hours', content: 'Opening hours' }
    ]);
    await database.delete(documents).where(eq(documents.id, documentId));

    expect(await database.$count(chunks)).toBe(0);
  });

  it('refuses two chunks on the same position of one document', async () => {
    const documentId = await insertDocument();
    const chunk = { documentId, position: 0, headingPath: 'Support', content: 'Introduction' };

    await database.insert(chunks).values(chunk);

    await expect(database.insert(chunks).values(chunk)).rejects.toMatchObject({
      cause: { constraint: 'chunks_document_id_position_key' }
    });
  });
});
