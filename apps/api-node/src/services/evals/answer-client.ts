// Asks a backend over HTTP, by the contract only: the same client works for api-node and, in stage 8, for api-laravel.
import { z } from 'zod';

import { readEventData, readLines } from '@/utils/read-lines';

import { modelUsageSchema } from './run-records';

const ANSWER_TIMEOUT_MS = 120_000;
const HTTP_OK = 200;

const tokenSchema = z.object({ text: z.string() });

const doneSchema = z.object({
  isCovered: z.boolean(),
  isCutOff: z.boolean(),
  sources: z.array(z.object({ url: z.string() })),
  // Required here: without EXPOSE_USAGE=true we would not know which model answered.
  usage: modelUsageSchema.nullable()
});

const errorSchema = z.object({ status: z.number(), code: z.string(), message: z.string() });
const eventSchema = z.union([tokenSchema, doneSchema, errorSchema]);

const searchResponseSchema = z.object({
  results: z.array(z.object({ url: z.string(), headingPath: z.string(), content: z.string(), score: z.number() }))
});

type PostOptions = {
  url: string;
  body: object;
};

type PartsRequest = {
  question: string;
  limit: number;
};

const postToApi = async ({ url, body }: PostOptions) => {
  const response = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(ANSWER_TIMEOUT_MS)
  });

  if (response.status !== HTTP_OK || !response.body) {
    const errorText = await response.text();
    const message = `The API answered ${String(response.status)}: ${errorText}`;

    throw new Error(message);
  }

  return { response, body: response.body };
};

export const createAnswerClient = (baseUrl: string) => {
  const askQuestion = async (question: string) => {
    const startedAt = performance.now();
    const { body } = await postToApi({ url: `${baseUrl}/api/ask`, body: { question } });
    const lines = readLines(body);
    let text = '';
    let firstTextMs: number | null = null;

    for await (const eventData of readEventData(lines)) {
      const rawEvent: unknown = JSON.parse(eventData);
      const event = eventSchema.parse(rawEvent);

      if ('code' in event) {
        const message = `The answer ended with ${event.code}: ${event.message}`;

        throw new Error(message);
      }

      if ('sources' in event) {
        const totalMs = performance.now() - startedAt;

        return { ...event, text, firstTextMs, totalMs: Math.round(totalMs) };
      }

      const elapsedMs = performance.now() - startedAt;

      firstTextMs ??= Math.round(elapsedMs);
      text += event.text;
    }

    throw new Error('The answer ended without a last event');
  };

  const findParts = async ({ question, limit }: PartsRequest) => {
    const { response } = await postToApi({ url: `${baseUrl}/api/search`, body: { query: question, limit } });
    const rawResults: unknown = await response.json();

    return searchResponseSchema.parse(rawResults).results;
  };

  return { askQuestion, findParts };
};

export type AnswerClient = ReturnType<typeof createAnswerClient>;
