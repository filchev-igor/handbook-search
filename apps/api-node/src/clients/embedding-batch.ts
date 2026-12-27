import { z } from 'zod';

import type { EmbeddingBatch } from '@/types/embedder';

import { UpstreamError } from './upstream-error';

/** The size of `chunks.embedding`; both models give it (Gemini on request, embeddinggemma by default). */
export const EMBEDDING_DIMENSIONS = 768;

/** One vector of an answer: the exact size, only finite numbers. */
export const vectorSchema = z.array(z.number()).length(EMBEDDING_DIMENSIONS);

type BatchCheck = {
  batch: EmbeddingBatch;
  textCount: number;
};

type AnswerCheck<ParsedAnswer> = {
  schema: z.ZodType<ParsedAnswer>;
  rawAnswer: unknown;
};

/** Checks the shape of a provider's answer; a wrong vector size stops here and never reaches the database. */
export const parseEmbeddingAnswer = <ParsedAnswer>({ schema, rawAnswer }: AnswerCheck<ParsedAnswer>) => {
  const parsed = schema.safeParse(rawAnswer);

  if (!parsed.success) {
    const [firstIssue] = parsed.error.issues;
    const place = firstIssue?.path.join('.') ?? '';
    const reason = firstIssue?.message ?? 'unknown';

    throw new UpstreamError({ message: `Unexpected embedding answer at "${place}": ${reason}`, status: null });
  }

  return parsed.data;
};

/** A missing vector would shift the others to the wrong chunks. */
export const checkVectorCount = ({ batch, textCount }: BatchCheck) => {
  const vectorCount = batch.vectors.length;

  if (vectorCount !== textCount) {
    const message = `Expected ${String(textCount)} vectors, received ${String(vectorCount)}`;

    throw new UpstreamError({ message, status: null });
  }

  return batch;
};
