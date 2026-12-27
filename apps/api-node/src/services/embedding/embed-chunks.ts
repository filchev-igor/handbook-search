import { setTimeout as sleep } from 'node:timers/promises';

import type { Database } from '@/db/document-store';
import { readPendingChunks, saveChunkVectors } from '@/db/embedding-store';
import type { Embedder } from '@/types/embedder';
import { calculatePauseMs } from '@/utils/calculate-pause';
import { estimateTokens } from '@/utils/estimate-tokens';

import type { EmbeddingPlan } from './plan-embedding';

export type BatchReport = {
  batchNumber: number;
  chunkCount: number;
  tokenCount: number;
  latencyMs: number;
};

type EmbedOptions = {
  database: Database;
  embedder: Embedder;
  plan: EmbeddingPlan;
  onBatchSaved: (report: BatchReport) => void;
};

type BatchOptions = {
  database: Database;
  embedder: Embedder;
  limit: number;
};

type PendingChunk = Awaited<ReturnType<typeof readPendingChunks>>[number];

type PairOptions = {
  pendingChunks: PendingChunk[];
  vectors: number[][];
};

/** Joins chunks and vectors by their order; a missing vector stops the run before anything is written. */
const pairChunkVectors = ({ pendingChunks, vectors }: PairOptions) => {
  const findVector = (i: number) => {
    const vector = vectors[i];

    if (!vector) {
      throw new Error('The provider returned fewer vectors than chunks');
    }

    return vector;
  };

  return pendingChunks.map((chunk, i) => ({ chunkId: chunk.id, vector: findVector(i) }));
};

const countCharacters = (pendingChunks: PendingChunk[]) => {
  return pendingChunks.reduce((total, chunk) => total + chunk.headingPath.length + chunk.content.length, 0);
};

const embedBatch = async ({ database, embedder, limit }: BatchOptions) => {
  const { embeddingModel } = embedder;
  const pendingChunks = await readPendingChunks({ database, embeddingModel, limit });

  if (pendingChunks.length === 0) {
    return null;
  }

  const startedAt = performance.now();
  const { vectors, inputTokens } = await embedder.embedDocuments({ documents: pendingChunks });
  const elapsedMs = performance.now() - startedAt;
  const chunkVectors = pairChunkVectors({ pendingChunks, vectors });

  await saveChunkVectors({ database, embeddingModel, chunkVectors });

  const characterCount = countCharacters(pendingChunks);
  const tokenCount = inputTokens ?? estimateTokens(characterCount);

  return { chunkCount: pendingChunks.length, tokenCount, latencyMs: Math.round(elapsedMs) };
};

/**
 * Embeds the planned chunks batch by batch. Every batch is saved before the next call,
 * so a stopped run loses at most one batch and the next run goes on from there.
 */
export const embedChunks = async ({ database, embedder, plan, onBatchSaved }: EmbedOptions) => {
  const { batchSize, pace } = embedder.runSettings;

  for (let batchNumber = 1; batchNumber <= plan.batchCount; batchNumber += 1) {
    // The last batch may be smaller: with a limit of 10 and batches of 8, the second one takes 10 - 8 = 2.
    const remainingCount = plan.chunkCount - (batchNumber - 1) * batchSize;
    const limit = Math.min(batchSize, remainingCount);
    const batch = await embedBatch({ database, embedder, limit });

    // Fewer chunks than planned: an ingest removed some of them during the run.
    if (!batch) {
      break;
    }

    onBatchSaved({ batchNumber, ...batch });

    if (pace && batchNumber < plan.batchCount) {
      const pauseMs = calculatePauseMs({ textCount: batch.chunkCount, tokenCount: batch.tokenCount, pace });

      await sleep(pauseMs);
    }
  }
};
