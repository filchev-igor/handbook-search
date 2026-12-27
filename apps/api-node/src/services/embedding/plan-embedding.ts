import type { Database } from '@/db/document-store';
import { countPendingChunks } from '@/db/embedding-store';
import type { Embedder } from '@/types/embedder';
import { calculatePauseMs } from '@/utils/calculate-pause';
import { estimateTokens } from '@/utils/estimate-tokens';

const TOKENS_PER_MILLION = 1_000_000;
const MS_PER_MINUTE = 60_000;

type PlanOptions = {
  database: Database;
  embedder: Embedder;
  /** Embed at most this many chunks; without it, all that are left. */
  chunkLimit?: number | undefined;
};

type MinutesOptions = {
  embedder: Embedder;
  chunkCount: number;
  tokenEstimate: number;
};

export type EmbeddingPlan = {
  chunkCount: number;
  batchCount: number;
  tokenEstimate: number;
  /** The pauses between the calls; null when the provider has no quota and the time is not known. */
  minutesEstimate: number | null;
  usdEstimate: number;
};

const estimateMinutes = ({ embedder, chunkCount, tokenEstimate }: MinutesOptions) => {
  const { pace } = embedder.runSettings;

  if (!pace) {
    return null;
  }

  const minutes = calculatePauseMs({ textCount: chunkCount, tokenCount: tokenEstimate, pace }) / MS_PER_MINUTE;

  return Math.ceil(minutes);
};

/** What a run will take and cost, before any call to the provider. */
export const planEmbedding = async ({ database, embedder, chunkLimit }: PlanOptions): Promise<EmbeddingPlan> => {
  const { batchSize, usdPerMillionTokens } = embedder.runSettings;
  const pending = await countPendingChunks({ database, embeddingModel: embedder.embeddingModel });
  const requestedCount = chunkLimit ?? pending.chunkCount;
  const chunkCount = Math.min(pending.chunkCount, requestedCount);
  // With a limit only a part is embedded: 10 chunks of 3,030 take about 10/3,030 of the characters.
  const chunkShare = pending.chunkCount === 0 ? 0 : chunkCount / pending.chunkCount;
  const characterCount = pending.characterCount * chunkShare;
  const tokenEstimate = estimateTokens(characterCount);
  const fullBatches = chunkCount / batchSize;

  return {
    chunkCount,
    // 5 chunks in batches of 2 are 2.5, so 3 calls.
    batchCount: Math.ceil(fullBatches),
    tokenEstimate,
    minutesEstimate: estimateMinutes({ embedder, chunkCount, tokenEstimate }),
    usdEstimate: (tokenEstimate / TOKENS_PER_MILLION) * usdPerMillionTokens
  };
};
