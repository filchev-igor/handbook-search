import { createEmbedder } from '@/clients/create-embedder';
import type { Config } from '@/config';
import { createDatabaseConnection } from '@/db/client';
import { countPendingChunks } from '@/db/embedding-store';
import { chunks } from '@/db/schema';

/** Without this check a database with half of its vectors would give low numbers that mean nothing. */
export const checkVectors = async (config: Config) => {
  const { embeddingModel } = createEmbedder(config);
  const connection = createDatabaseConnection(config.DATABASE_URL);

  try {
    const pending = await countPendingChunks({ database: connection.database, embeddingModel });
    const chunkCount = await connection.database.$count(chunks);

    if (chunkCount === 0 || pending.chunkCount > 0) {
      const message = `${String(pending.chunkCount)} of ${String(chunkCount)} chunks have no vector of ${embeddingModel}; run embed first`;

      throw new Error(message);
    }

    return { chunkCount, embeddingModel };
  } finally {
    await connection.close();
  }
};
