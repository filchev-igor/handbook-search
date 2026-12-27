import { afterAll, afterEach, beforeEach, describe, expect, it } from 'vitest';

import { UpstreamError } from '@/clients/upstream-error';
import { createDatabaseConnection } from '@/db/client';
import { saveDocument } from '@/db/document-store';
import { saveChunkVectors } from '@/db/embedding-store';
import { chunks, documents } from '@/db/schema';
import { findTestDatabaseUrl } from '@/db/test-database';
import type { Embedder, EmbedQueryOptions } from '@/types/embedder';

import { createSearch } from './search';

const VECTOR_SIZE = 768;
const MODEL = 'model-a';

const testDatabaseUrl = findTestDatabaseUrl(process.env);

/** A vector in the plane of the first two axes: 0 degrees is the query, 90 degrees has nothing in common with it. */
const createVector = (degrees: number) => {
  const radians = (degrees * Math.PI) / 180;

  return Array.from({ length: VECTOR_SIZE }, (_, i) => [Math.cos(radians), Math.sin(radians)][i] ?? 0);
};

const createEmbedder = (embedQuery: Embedder['embedQuery']): Embedder => {
  return {
    embeddingModel: MODEL,
    runSettings: { batchSize: 1, pace: null, usdPerMillionTokens: 0 },
    embedDocuments: () => Promise.reject(new Error('not used here')),
    embedQuery
  };
};

const createWorkingEmbedder = () => {
  return createEmbedder(() => Promise.resolve({ vectors: [createVector(0)], inputTokens: 4 }));
};

/** A provider that never answers. */
const waitForAbort = ({ signal }: EmbedQueryOptions) => {
  return new Promise<never>((_resolve, reject) => {
    signal?.addEventListener('abort', () => {
      reject(new Error('aborted'));
    });
  });
};

describe.skipIf(!testDatabaseUrl)('createSearch', () => {
  const connectionUrl = testDatabaseUrl ?? '';
  const connection = createDatabaseConnection(connectionUrl);
  const { database } = connection;

  const embedChunk = async (content: string, options: { degrees: number; embeddingModel: string }) => {
    const rows = await database.select().from(chunks);
    const chunk = rows.find((row) => row.content === content);
    const chunkVectors = [{ chunkId: chunk?.id ?? 0, vector: createVector(options.degrees) }];

    await saveChunkVectors({ database, embeddingModel: options.embeddingModel, chunkVectors });
  };

  beforeEach(async () => {
    const contents = ['far', 'near', 'middle', 'other model', 'no vector'];
    const pageChunks = contents.map((content, position) => ({ position, headingPath: 'Page > Part', content }));
    const document = { sourcePath: 'handbook/page.md', url: 'https://example.com/', title: 'Page', contentHash: 'h' };

    await saveDocument({ database, document, pageChunks });
    await embedChunk('far', { degrees: 90, embeddingModel: MODEL });
    await embedChunk('near', { degrees: 0, embeddingModel: MODEL });
    await embedChunk('middle', { degrees: 60, embeddingModel: MODEL });
    await embedChunk('other model', { degrees: 0, embeddingModel: 'model-b' });
  });

  afterEach(async () => {
    await database.delete(documents);
  });

  afterAll(async () => {
    await connection.close();
  });

  it('returns the nearest chunks first and never those of another model', async () => {
    const search = createSearch({ database, embedder: createWorkingEmbedder() });

    const { results } = await search({ query: 'q', limit: 5 });

    expect(results.map((result) => result.content)).toEqual(['near', 'middle', 'far']);
  });

  it('gives the page of a chunk and the similarity as the score', async () => {
    const search = createSearch({ database, embedder: createWorkingEmbedder() });

    const { results, usage } = await search({ query: 'q', limit: 2 });

    expect(results).toHaveLength(2);
    expect(results[0]).toMatchObject({ title: 'Page', url: 'https://example.com/', headingPath: 'Page > Part' });
    expect(results[0]?.score).toBeCloseTo(1);
    // The cosine of 60 degrees.
    expect(results[1]?.score).toBeCloseTo(0.5);
    expect(usage).toMatchObject({ embeddingModel: MODEL, inputTokens: 4 });
  });

  it('says that the search is unavailable when the provider fails', async () => {
    const providerError = new UpstreamError({ message: 'quota', status: 429 });
    const search = createSearch({ database, embedder: createEmbedder(() => Promise.reject(providerError)) });

    await expect(search({ query: 'q', limit: 5 })).rejects.toMatchObject({
      name: 'SearchUnavailableError',
      cause: providerError
    });
  });

  it('stops when the client leaves, and does not call it a failure of the provider', async () => {
    const search = createSearch({ database, embedder: createEmbedder(waitForAbort) });
    const controller = new AbortController();
    const rejection = expect(search({ query: 'q', limit: 5, signal: controller.signal })).rejects.toMatchObject({
      name: 'AbortError'
    });

    controller.abort();
    await rejection;
  });

  it('stops waiting for the provider at the time limit', async () => {
    const search = createSearch({ database, embedder: createEmbedder(waitForAbort), embeddingTimeoutMs: 20 });

    await expect(search({ query: 'q', limit: 5 })).rejects.toMatchObject({ name: 'SearchUnavailableError' });
  });
});
