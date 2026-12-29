import { afterEach, describe, expect, it } from 'vitest';

import { buildApp } from '@/app';
import type { AnswerUsage, Ask, AskDoneEvent, AskEvent } from '@/types/ask';
import { AnswerUnavailableError, SearchUnavailableError } from '@/types/request-errors';

const SOURCE = { title: 'On-call', url: 'https://handbook.gitlab.com/handbook/support/on-call/' };
const SEARCH_USAGE = { embeddingModel: 'model-a', inputTokens: 5, embeddingMs: 1, databaseMs: 1 };

const MODEL_USAGE = {
  provider: 'gemini',
  model: 'model-b',
  promptVersion: 'answer-v2',
  inputTokens: 900,
  outputTokens: 40
};
const ANSWER_USAGE: AnswerUsage = { ...MODEL_USAGE, costUsd: 0.001, firstTextMs: 1, answerMs: 2 };

const DONE: AskDoneEvent = {
  type: 'done',
  isCovered: true,
  isCutOff: false,
  sources: [SOURCE],
  usage: { search: SEARCH_USAGE, topScore: 0.8, answer: ANSWER_USAGE }
};

type App = ReturnType<typeof buildApp>;

let openApp: App | undefined;

const createApp = (ask: Ask, isUsageExposed?: boolean) => {
  const search = () => Promise.reject(new Error('not used here'));
  const usageOptions = isUsageExposed === undefined ? {} : { isUsageExposed };

  const llmName = { provider: 'fake', model: 'fake-model' };

  openApp = buildApp({ logLevel: 'silent', llmName, ping: () => Promise.resolve(), search, ask, ...usageOptions });

  return openApp;
};

const createWorkingAsk = (events: AskEvent[], error?: Error) => {
  const questions: string[] = [];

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

  return { ask, questions };
};

const post = (app: App, payload: object) => {
  return app.inject({ method: 'POST', url: '/api/ask', payload });
};

afterEach(async () => {
  await openApp?.close();
  openApp = undefined;
});

describe('POST /api/ask', () => {
  it('streams the events in the format of the contract, without the data for the log', async () => {
    const { ask } = createWorkingAsk([{ type: 'token', text: 'Call\nthe manager.' }, DONE]);

    const response = await post(createApp(ask), { question: 'Who is on call?' });
    const doneData = JSON.stringify({ isCovered: true, isCutOff: false, sources: [SOURCE] });
    const expectedLines = [
      'event: token',
      // The line break inside the text stays escaped, so the data is one line.
      String.raw`data: {"text":"Call\nthe manager."}`,
      '',
      'event: done',
      `data: ${doneData}`,
      '',
      ''
    ];

    expect(response.statusCode).toBe(200);
    expect(response.headers).toMatchObject({
      'content-type': 'text/event-stream; charset=utf-8',
      'cache-control': 'no-cache'
    });
    expect(response.body.split('\n')).toEqual(expectedLines);
  });

  it.each([
    { name: 'the model and its tokens, without the price', answer: ANSWER_USAGE, usage: MODEL_USAGE },
    { name: 'null when the model was not called', answer: null, usage: null }
  ])('adds the usage when it is turned on: $name', async ({ answer, usage }) => {
    const { ask } = createWorkingAsk([{ ...DONE, usage: { ...DONE.usage, answer } }]);

    const response = await post(createApp(ask, true), { question: 'Who?' });
    const doneData = JSON.stringify({ isCovered: true, isCutOff: false, sources: [SOURCE], usage });
    const expectedBody = `event: done\ndata: ${doneData}\n\n`;

    expect(response.body).toBe(expectedBody);
  });

  it.each([
    ['"status":503,"code":"ANSWER_UNAVAILABLE"', new AnswerUnavailableError('quota of project 12345 is over')],
    ['"status":500,"code":"INTERNAL_ERROR"', new Error('secret detail 12345')]
  ])('ends with one error event %s when the answer breaks, without the reason', async (expectedFields, error) => {
    const { ask } = createWorkingAsk([{ type: 'token', text: 'Call ' }], error);

    const response = await post(createApp(ask), { question: 'Who?' });
    const lastEvent = response.body.split('\n\n').at(-2);

    expect(lastEvent).toMatch(/^event: error\n/);
    expect(lastEvent).toContain(expectedFields);
    expect(response.body).not.toContain('12345');
    expect(response.body).not.toContain('event: done');
  });

  it('answers with a normal 503 when the search fails before the stream', async () => {
    const app = createApp(() => Promise.reject(new SearchUnavailableError('quota')));

    const response = await post(app, { question: 'Who?' });

    expect(response.statusCode).toBe(503);
    expect(response.json()).toMatchObject({ status: 503, code: 'SEARCH_UNAVAILABLE' });
  });

  it.each([
    ['no question', {}],
    ['only spaces', { question: '   ' }],
    ['a question of 501 characters', { question: 'a'.repeat(501) }],
    ['an unknown field', { question: 'a', model: 'other' }]
  ])('refuses %s with 400 and does not ask', async (_name, payload) => {
    const { ask, questions } = createWorkingAsk([DONE]);

    const response = await post(createApp(ask), payload);

    expect(response.statusCode).toBe(400);
    expect(response.json()).toMatchObject({ status: 400, code: 'BAD_REQUEST' });
    expect(questions).toEqual([]);
  });
});
