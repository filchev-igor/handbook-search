import { eq, sql } from 'drizzle-orm';
import { afterAll, afterEach, describe, expect, it } from 'vitest';

import { createAnswerCache } from './answer-cache';
import { createDatabaseConnection } from './client';
import { deleteDocuments, saveDocument } from './document-store';
import { saveChunkVectors } from './embedding-store';
import { answerCache, documents } from './schema';
import { findTestDatabaseUrl } from './test-database';

const TTL_SECONDS = 86_400;
const KEY = 'a'.repeat(64);
const OTHER_KEY = 'b'.repeat(64);
const ANSWER = { text: 'Call her.', isCovered: true, sources: [{ title: 'Page', url: 'https://example.com/a' }] };
const DOCUMENT = { sourcePath: 'handbook/page.md', url: 'https://example.com/a', title: 'Page', contentHash: 'hash' };

const testDatabaseUrl = findTestDatabaseUrl(process.env);

describe.skipIf(!testDatabaseUrl)('createAnswerCache', () => {
  const connectionUrl = testDatabaseUrl ?? '';
  const connection = createDatabaseConnection(connectionUrl);
  const { database } = connection;
  const cache = createAnswerCache({ database, ttlSeconds: TTL_SECONDS });

  /** Makes the stored answer look older, because the clock is the one of PostgreSQL. */
  const moveExpiry = async (interval: string) => {
    await database.update(answerCache).set({ expiresAt: sql`now() + ${interval}::interval` });
  };

  const countRows = () => database.$count(answerCache);

  afterEach(async () => {
    await database.delete(documents);
    await database.delete(answerCache);
  });

  afterAll(async () => {
    await connection.close();
  });

  it('gives back what was saved, and nothing for another key', async () => {
    await cache.save({ cacheKey: KEY, answer: ANSWER });

    await expect(cache.find(KEY)).resolves.toEqual(ANSWER);
    await expect(cache.find(OTHER_KEY)).resolves.toBeNull();
  });

  it('keeps an answer for the time of the config, by the clock of the database', async () => {
    await cache.save({ cacheKey: KEY, answer: ANSWER });

    const secondsLeft = sql<number>`extract(epoch FROM ${answerCache.expiresAt} - now())`.mapWith(Number);
    const [row] = await database.select({ secondsLeft }).from(answerCache);
    const secondsAfterSlowTest = TTL_SECONDS - 60;

    expect(row?.secondsLeft).toBeGreaterThan(secondsAfterSlowTest);
    expect(row?.secondsLeft).toBeLessThanOrEqual(TTL_SECONDS);
  });

  it('finds an answer just before its end and not after it', async () => {
    await cache.save({ cacheKey: KEY, answer: ANSWER });

    await moveExpiry('1 minute');
    await expect(cache.find(KEY)).resolves.toEqual(ANSWER);

    await moveExpiry('-1 millisecond');
    await expect(cache.find(KEY)).resolves.toBeNull();
  });

  it('replaces an answer with the same key', async () => {
    await cache.save({ cacheKey: KEY, answer: ANSWER });
    await cache.save({ cacheKey: KEY, answer: { text: '', isCovered: false, sources: [] } });

    await expect(cache.find(KEY)).resolves.toEqual({ text: '', isCovered: false, sources: [] });
  });

  it('removes the expired answers with the next write', async () => {
    await cache.save({ cacheKey: KEY, answer: ANSWER });
    await moveExpiry('-1 second');
    await cache.save({ cacheKey: OTHER_KEY, answer: ANSWER });

    await expect(countRows()).resolves.toBe(1);
  });

  it('refuses a row whose sources have another form', async () => {
    await cache.save({ cacheKey: KEY, answer: ANSWER });
    await database
      .update(answerCache)
      .set({ sources: [{ name: 'Page' }] })
      .where(eq(answerCache.cacheKey, KEY));

    await expect(cache.find(KEY)).rejects.toThrow();
  });

  it.each([
    ['a page is saved', () => saveDocument({ database, document: DOCUMENT, pageChunks: [] })],
    ['pages are deleted', () => deleteDocuments({ database, sourcePaths: ['handbook/page.md'] })],
    ['vectors are saved', () => saveChunkVectors({ database, embeddingModel: 'model-a', chunkVectors: [] })]
  ])('is empty after %s', async (_name, changeData) => {
    await cache.save({ cacheKey: KEY, answer: ANSWER });
    await changeData();

    await expect(countRows()).resolves.toBe(0);
  });

  it('stays as it was when an ingest had nothing to delete', async () => {
    await cache.save({ cacheKey: KEY, answer: ANSWER });
    await deleteDocuments({ database, sourcePaths: [] });

    await expect(countRows()).resolves.toBe(1);
  });
});
