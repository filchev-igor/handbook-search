import { asc } from 'drizzle-orm';
import { afterAll, afterEach, beforeEach, describe, expect, it } from 'vitest';

import { createDatabaseConnection } from '@/db/client';
import { saveDocument } from '@/db/document-store';
import { saveChunkVectors } from '@/db/embedding-store';
import { chunks, documents } from '@/db/schema';
import { findTestDatabaseUrl } from '@/db/test-database';
import type { Embedder, EmbedDocumentsOptions } from '@/types/embedder';

import { type BatchReport, embedChunks } from './embed-chunks';
import { planEmbedding } from './plan-embedding';

const VECTOR_SIZE = 768;
const CHUNK_COUNT = 5;
const BATCH_SIZE = 2;

type FakeOptions = {
  embeddingModel?: string;
  /** The call that fails, from 1. */
  failingCall?: number;
};

const testDatabaseUrl = findTestDatabaseUrl(process.env);

const createVector = (value: number) => {
  return Array.from({ length: VECTOR_SIZE }, () => value);
};

/** The vector of a text is filled with the number at its end, so a vector on a wrong chunk is seen. */
const createFakeEmbedder = ({ embeddingModel = 'model-a', failingCall }: FakeOptions = {}) => {
  const calls: string[][] = [];

  const embedDocuments = ({ documents: texts }: EmbedDocumentsOptions) => {
    calls.push(texts.map((text) => text.content));

    if (calls.length === failingCall) {
      return Promise.reject(new Error('quota is over'));
    }

    const vectors = texts.map((text) => createVector(Number(text.content.at(-1))));

    return Promise.resolve({ vectors, inputTokens: 10 });
  };

  const embedder: Embedder = {
    embeddingModel,
    runSettings: { batchSize: BATCH_SIZE, pace: null, usdPerMillionTokens: 0.2 },
    embedDocuments,
    embedQuery: () => Promise.reject(new Error('not used here'))
  };

  return { embedder, calls };
};

describe.skipIf(!testDatabaseUrl)('embedChunks', () => {
  const connectionUrl = testDatabaseUrl ?? '';
  const connection = createDatabaseConnection(connectionUrl);
  const { database } = connection;

  const savePage = async () => {
    const positions = Array.from({ length: CHUNK_COUNT }, (_, i) => i);
    const pageChunks = positions.map((i) => ({ position: i, headingPath: 'Page', content: `Text ${String(i)}` }));
    const document = { sourcePath: 'handbook/page.md', url: 'https://example.com', title: 'Page', contentHash: 'hash' };

    await saveDocument({ database, document, pageChunks });
  };

  const run = async (embedder: Embedder, chunkLimit?: number) => {
    const reports: BatchReport[] = [];
    const plan = await planEmbedding({ database, embedder, chunkLimit });

    await embedChunks({ database, embedder, plan, onBatchSaved: (report) => reports.push(report) });

    return reports;
  };

  const readRows = async () => {
    const rows = await database.select().from(chunks).orderBy(asc(chunks.position));

    return rows.map((row) => ({ model: row.embeddingModel, firstNumber: row.embedding?.[0] ?? null }));
  };

  beforeEach(async () => {
    await savePage();
  });

  afterEach(async () => {
    await database.delete(documents);
  });

  afterAll(async () => {
    await connection.close();
  });

  it('gives every chunk its own vector and the name of the model', async () => {
    const { embedder } = createFakeEmbedder();
    const reports = await run(embedder);

    expect(reports.map((report) => report.chunkCount)).toEqual([2, 2, 1]);
    expect(await readRows()).toEqual([0, 1, 2, 3, 4].map((firstNumber) => ({ model: 'model-a', firstNumber })));
  });

  it('calls nobody when every chunk has a vector', async () => {
    await run(createFakeEmbedder().embedder);

    const { embedder, calls } = createFakeEmbedder();

    await run(embedder);

    expect(calls).toEqual([]);
  });

  it('keeps the saved batches when a call fails, and goes on from there', async () => {
    const failingRun = run(createFakeEmbedder({ failingCall: 2 }).embedder);

    await expect(failingRun).rejects.toThrow('quota is over');
    expect((await readRows()).filter((row) => row.model !== null)).toHaveLength(BATCH_SIZE);

    const { embedder, calls } = createFakeEmbedder();

    await run(embedder);

    expect(calls).toEqual([['Text 2', 'Text 3'], ['Text 4']]);
  });

  it('makes the vectors again for another model', async () => {
    await run(createFakeEmbedder().embedder);
    await run(createFakeEmbedder({ embeddingModel: 'model-b' }).embedder);

    expect((await readRows()).map((row) => row.model)).toEqual(Array.from({ length: CHUNK_COUNT }, () => 'model-b'));
  });

  it('stops at the limit, also in the middle of a batch', async () => {
    const { embedder, calls } = createFakeEmbedder();

    await run(embedder, 3);

    expect(calls).toEqual([['Text 0', 'Text 1'], ['Text 2']]);
  });

  it('plans the calls, tokens and price without calling the provider', async () => {
    const { embedder, calls } = createFakeEmbedder();
    const plan = await planEmbedding({ database, embedder });

    // 5 chunks of 10 characters ("Page" and "Text 0") are 50 characters, 13 tokens.
    expect(plan).toMatchObject({ chunkCount: 5, batchCount: 3, tokenEstimate: 13, minutesEstimate: null });
    // 13 tokens at 0.2 USD for a million: 2.6 millionths of a dollar.
    const microUsd = plan.usdEstimate * 1_000_000;

    expect(microUsd).toBeCloseTo(2.6);
    expect(calls).toEqual([]);
  });

  it('writes nothing for a chunk that an ingest has replaced', async () => {
    const [oldChunk] = await database.select().from(chunks).limit(1);

    await savePage();
    await saveChunkVectors({
      database,
      embeddingModel: 'model-a',
      chunkVectors: [{ chunkId: oldChunk?.id ?? 0, vector: createVector(1) }]
    });

    expect((await readRows()).every((row) => row.model === null)).toBe(true);
  });
});
