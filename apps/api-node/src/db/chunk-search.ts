import { asc, cosineDistance, eq, sql } from 'drizzle-orm';

import type { SearchResult } from '@/types/search';

import type { Database } from './document-store';
import { chunks, documents } from './schema';

type ChunkSearchOptions = {
  database: Database;
  queryVector: number[];
  embeddingModel: string;
  limit: number;
};

/** The chunks nearest to the query; only vectors of the same model and text format are compared. */
export const findNearestChunks = async ({
  database,
  queryVector,
  embeddingModel,
  limit
}: ChunkSearchOptions): Promise<SearchResult[]> => {
  // `embedding <=> query`: 0 for the same direction, 1 for a right angle, 2 for the opposite.
  const distance = cosineDistance(chunks.embedding, queryVector);

  return (
    database
      .select({
        title: documents.title,
        url: documents.url,
        headingPath: chunks.headingPath,
        content: chunks.content,
        score: sql<number>`1 - (${distance})`
      })
      .from(chunks)
      .innerJoin(documents, eq(chunks.documentId, documents.id))
      .where(eq(chunks.embeddingModel, embeddingModel))
      // Ordered by the distance itself, not by the score: only this form can use the HNSW index.
      .orderBy(asc(distance))
      .limit(limit)
  );
};
