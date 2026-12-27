import { z } from 'zod';

import type { EmbeddingRunSettings, EmbedTexts, EmbedTextsOptions } from '@/types/embedder';

import { checkVectorCount, EMBEDDING_DIMENSIONS, parseEmbeddingAnswer, vectorSchema } from './embedding-batch';
import { postJson } from './post-json';

export const GEMINI_EMBEDDING_MODEL = 'gemini-embedding-2';
const GEMINI_API_URL = 'https://generativelanguage.googleapis.com';
const GEMINI_TIMEOUT_MS = 30_000;

/*
 * 80% of the limits of the paid Tier 1: 3,000 requests and 1,000,000 tokens a minute, no limit of a day (AI Studio,
 * December 2026). Google counts every text of a batch as a request, so the first limit is a limit of texts.
 * The free tier is 30 times slower (100 requests, 30,000 tokens, 1,000 requests a day): this pace is too fast for it.
 */
export const GEMINI_RUN_SETTINGS: EmbeddingRunSettings = {
  batchSize: 20,
  pace: { textsPerMinute: 2_400, tokensPerMinute: 800_000 },
  usdPerMillionTokens: 0.2
};

const answerSchema = z.object({
  embeddings: z.array(z.object({ values: vectorSchema })),
  usageMetadata: z.object({ promptTokenCount: z.number().int().optional() }).optional()
});

type GeminiOptions = {
  apiKey: string;
  /** Tests point it to a local server. */
  baseUrl?: string | undefined;
  retryDelayMs?: number | undefined;
};

const createEmbedRequest = (text: string) => {
  return {
    model: `models/${GEMINI_EMBEDDING_MODEL}`,
    content: { parts: [{ text }] },
    // The default is 3,072 numbers, above the HNSW limit of 2,000. A text that is too long is an error, not a silent cut.
    embedContentConfig: { outputDimensionality: EMBEDDING_DIMENSIONS, autoTruncate: false }
  };
};

export const createGeminiEmbeddings = ({
  apiKey,
  baseUrl = GEMINI_API_URL,
  retryDelayMs
}: GeminiOptions): EmbedTexts => {
  const url = `${baseUrl}/v1beta/models/${GEMINI_EMBEDDING_MODEL}:batchEmbedContents`;

  return async ({ texts, signal }: EmbedTextsOptions) => {
    const rawAnswer = await postJson({
      url,
      // In a header, not in the URL: URLs end up in logs.
      headers: { 'x-goog-api-key': apiKey },
      body: { requests: texts.map((text) => createEmbedRequest(text)) },
      timeoutMs: GEMINI_TIMEOUT_MS,
      retryDelayMs,
      signal
    });
    const { embeddings, usageMetadata } = parseEmbeddingAnswer({ schema: answerSchema, rawAnswer });
    const batch = {
      vectors: embeddings.map((embedding) => embedding.values),
      inputTokens: usageMetadata?.promptTokenCount ?? null
    };

    return checkVectorCount({ batch, textCount: texts.length });
  };
};
