import { z } from 'zod';

import type { EmbeddingRunSettings, EmbedTexts, EmbedTextsOptions } from '@/types/embedder';

import { checkVectorCount, EMBEDDING_DIMENSIONS, parseEmbeddingAnswer, vectorSchema } from './embedding-batch';
import { postJson } from './post-json';

export const GEMINI_EMBEDDING_MODEL = 'gemini-embedding-2';
const GEMINI_API_URL = 'https://generativelanguage.googleapis.com';
const GEMINI_TIMEOUT_MS = 30_000;

/*
 * The free tier allows 100 requests and 30,000 tokens a minute (AI Studio, December 2026). We stay at 80%: the count of
 * tokens is partly an estimate. Every text is counted as a request, the stricter of the two ways Google may count.
 */
export const GEMINI_RUN_SETTINGS: EmbeddingRunSettings = {
  batchSize: 20,
  pace: { textsPerMinute: 80, tokensPerMinute: 24_000 },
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
