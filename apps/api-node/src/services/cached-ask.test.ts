import { describe, expect, it } from 'vitest';

import type { AnswerCache, CachedAnswer } from '@/types/answer-cache';
import type { Ask, AskDoneEvent, AskEvent } from '@/types/ask';
import { AnswerUnavailableError } from '@/types/request-errors';
import { collectValues } from '@/utils/collect-values';

import { createCachedAsk } from './cached-ask';

const SOURCES = [{ title: 'Page', url: 'https://example.com/a' }];
const USAGE = {
  search: { embeddingModel: 'a', inputTokens: 5, embeddingMs: 1, databaseMs: 1 },
  topScore: 1,
  answer: null
};
const DONE: AskDoneEvent = { type: 'done', isCovered: true, isCutOff: false, sources: SOURCES, usage: USAGE };
const NOT_COVERED: AskDoneEvent = { ...DONE, isCovered: false, sources: [] };

const ANSWER: AskEvent[] = [{ type: 'token', text: 'Call ' }, { type: 'token', text: 'her.' }, DONE];

const ANSWER_SETTINGS = {
  promptVersion: 'answer-v2',
  llmName: { provider: 'gemini', model: 'model-a' },
  embeddingModel: 'model-b',
  relevanceThreshold: 0.65,
  partLimit: 5
};

type PrepareOptions = {
  events?: AskEvent[];
  /** Thrown after the events. */
  error?: Error;
  brokenCall?: keyof AnswerCache;
};

const createMemoryCache = (brokenCall?: keyof AnswerCache): AnswerCache => {
  const answers = new Map<string, CachedAnswer>();
  // As the database driver does it: the values of the query are in the message.
  const failure = Object.assign(new Error('Failed query, params: Call her.'), { code: '42P01' });

  return {
    find: (cacheKey) => {
      const storedAnswer = answers.get(cacheKey) ?? null;

      return brokenCall === 'find' ? Promise.reject(failure) : Promise.resolve(storedAnswer);
    },
    save: ({ cacheKey, answer }) => {
      if (brokenCall === 'save') {
        return Promise.reject(failure);
      }

      answers.set(cacheKey, answer);

      return Promise.resolve();
    }
  };
};

const prepareAsk = ({ events = ANSWER, error, brokenCall }: PrepareOptions = {}) => {
  const questions: string[] = [];
  const warnings: unknown[] = [];

  const streamEvents = async function* () {
    for (const event of events) {
      yield await Promise.resolve(event);
    }

    if (error) {
      throw error;
    }
  };

  const ask: Ask = ({ question }) => {
    questions.push(question);

    return Promise.resolve(streamEvents());
  };
  const log = { warn: (fields: object, message: string) => warnings.push({ ...fields, message }) };
  const cachedAsk = createCachedAsk({ ask, cache: createMemoryCache(brokenCall), answerSettings: ANSWER_SETTINGS });

  const start = (question = 'Who?') => cachedAsk({ question, signal: new AbortController().signal, log });
  const readEvents = async (question?: string) => collectValues(await start(question));

  return { start, readEvents, questions, warnings };
};

describe('createCachedAsk', () => {
  it('gives the stored answer to the same question and asks nobody', async () => {
    const { readEvents, questions } = prepareAsk();

    await expect(readEvents('Who?')).resolves.toEqual(ANSWER);
    await expect(readEvents('who?')).resolves.toEqual([
      { type: 'token', text: 'Call her.' },
      { ...DONE, usage: null }
    ]);
    expect(questions).toEqual(['Who?']);
  });

  it('stores "not covered" too, without an empty piece of text', async () => {
    const { readEvents, questions } = prepareAsk({ events: [NOT_COVERED] });

    await readEvents();

    await expect(readEvents()).resolves.toEqual([{ ...NOT_COVERED, usage: null }]);
    expect(questions).toHaveLength(1);
  });

  it('asks again after an answer that was cut off', async () => {
    const { readEvents, questions } = prepareAsk({ events: [{ ...DONE, isCutOff: true }] });

    await readEvents();
    await readEvents();

    expect(questions).toHaveLength(2);
  });

  it('asks again after an answer that failed in the middle', async () => {
    const error = new AnswerUnavailableError('quota');
    const { readEvents, questions } = prepareAsk({ events: [{ type: 'token', text: 'Call ' }], error });

    await expect(readEvents()).rejects.toBe(error);
    await expect(readEvents()).rejects.toBe(error);
    expect(questions).toHaveLength(2);
  });

  it('asks again after an answer that the client did not read to the end', async () => {
    const { start, readEvents, questions } = prepareAsk();

    for await (const event of await start()) {
      expect(event).toEqual(ANSWER[0]);
      break;
    }

    await readEvents();

    expect(questions).toHaveLength(2);
  });

  it.each([
    { brokenCall: 'find' as const, message: 'answer cache not read' },
    { brokenCall: 'save' as const, message: 'answer cache not written' }
  ])('answers without the cache when $brokenCall fails, and logs only the code', async ({ brokenCall, message }) => {
    const { readEvents, warnings } = prepareAsk({ brokenCall });

    await expect(readEvents()).resolves.toEqual(ANSWER);
    expect(warnings).toEqual([{ errorCode: '42P01', message }]);
  });
});
