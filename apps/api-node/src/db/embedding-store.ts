import { asc, count, sql } from 'drizzle-orm';

import type { Database, Transaction } from './document-store';
import { answerCache, chunks } from './schema';

type PendingQuery = {
  database: Database;
  embeddingModel: string;
};

type PendingChunksQuery = PendingQuery & {
  limit: number;
};

export type ChunkVector = {
  chunkId: number;
  vector: number[];
};

type SaveOptions = {
  database: Database;
  embeddingModel: string;
  chunkVectors: ChunkVector[];
};

// IS DISTINCT FROM also finds NULL (a chunk without a vector); `<>` would skip it, because NULL <> 'x' is not true.
const isPending = (embeddingModel: string) => {
  return sql`${chunks.embeddingModel} IS DISTINCT FROM ${embeddingModel}`;
};

/** How much is left: chunks without a vector, or with a vector of another model or text format. */
export const countPendingChunks = async ({ database, embeddingModel }: PendingQuery) => {
  const chunkLength = sql`length(${chunks.headingPath}) + length(${chunks.content})`;
  // sum() of no rows is NULL; the driver returns it as text, so it is turned into a number.
  const characterCount = sql`coalesce(sum(${chunkLength}), 0)`.mapWith(Number);
  const [totals] = await database
    .select({ chunkCount: count(), characterCount })
    .from(chunks)
    .where(isPending(embeddingModel));

  return totals ?? { chunkCount: 0, characterCount: 0 };
};

export const readPendingChunks = async ({ database, embeddingModel, limit }: PendingChunksQuery) => {
  return database
    .select({ id: chunks.id, headingPath: chunks.headingPath, content: chunks.content })
    .from(chunks)
    .where(isPending(embeddingModel))
    .orderBy(asc(chunks.id))
    .limit(limit);
};

/**
 * Writes the vectors of one batch in one statement: all of them or none.
 * A chunk replaced by an ingest in the meantime has a new id, so its old vector finds no row and is dropped.
 * With new vectors the search finds other parts, so the cached answers go in the same transaction.
 */
export const saveChunkVectors = async ({ database, embeddingModel, chunkVectors }: SaveOptions) => {
  const chunkIds = chunkVectors.map(({ chunkId }) => chunkId);
  // pgvector reads a vector from text such as [0.1,0.2].
  const vectorTexts = chunkVectors.map(({ vector }) => JSON.stringify(vector));

  const writeVectors = async (transaction: Transaction) => {
    // sql.param sends an array as one parameter; without it Drizzle makes a parameter of every element.
    await transaction.execute(sql`
      UPDATE chunks
      SET embedding = batch.vector_text::vector, embedding_model = ${embeddingModel}
      FROM unnest(${sql.param(chunkIds)}::bigint[], ${sql.param(vectorTexts)}::text[]) AS batch (chunk_id, vector_text)
      WHERE chunks.id = batch.chunk_id
    `);
    await transaction.delete(answerCache);
  };

  await database.transaction(writeVectors);
};
