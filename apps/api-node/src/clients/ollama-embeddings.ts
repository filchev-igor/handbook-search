import { z } from 'zod';

import type { EmbeddingRunSettings, EmbedTexts, EmbedTextsOptions } from '@/types/embedder';

import { checkVectorCount, parseEmbeddingAnswer, vectorSchema } from './embedding-batch';
import { postJson } from './post-json';

export const OLLAMA_EMBEDDING_MODEL = 'embeddinggemma:300m';
// Long on purpose: the model runs on the CPU, and the first call also loads it into memory.
const OLLAMA_TIMEOUT_MS = 120_000;

/** Small batches: on a CPU a large one could take longer than the time limit. */
export const OLLAMA_RUN_SETTINGS: EmbeddingRunSettings = { batchSize: 8, pace: null, usdPerMillionTokens: 0 };

const answerSchema = z.object({
  embeddings: z.array(vectorSchema),
  prompt_eval_count: z.number().int().optional()
});

type OllamaOptions = {
  baseUrl: string;
  retryDelayMs?: number | undefined;
};

export const createOllamaEmbeddings = ({ baseUrl, retryDelayMs }: OllamaOptions): EmbedTexts => {
  const url = new URL('/api/embed', baseUrl).href;

  return async ({ texts, signal }: EmbedTextsOptions) => {
    const rawAnswer = await postJson({
      url,
      // Without `truncate: false` a text above 2,048 tokens would be cut silently.
      body: { model: OLLAMA_EMBEDDING_MODEL, input: texts, truncate: false },
      timeoutMs: OLLAMA_TIMEOUT_MS,
      retryDelayMs,
      signal
    });
    const parsedAnswer = parseEmbeddingAnswer({ schema: answerSchema, rawAnswer });
    const batch = { vectors: parsedAnswer.embeddings, inputTokens: parsedAnswer.prompt_eval_count ?? null };

    return checkVectorCount({ batch, textCount: texts.length });
  };
};
