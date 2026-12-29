import { afterEach, describe, expect, it } from 'vitest';

import { buildApp } from '@/app';
import { SearchUnavailableError } from '@/types/request-errors';
import type { Search, SearchRequest, SearchResult } from '@/types/search';

const RESULT: SearchResult = {
  title: 'On-call',
  url: 'https://handbook.gitlab.com/handbook/support/on-call/',
  headingPath: 'On-call > Weekend',
  content: 'Call the engineer.',
  score: 0.8
};
const USAGE = { embeddingModel: 'model-a', inputTokens: 5, embeddingMs: 1, databaseMs: 1 };

type App = ReturnType<typeof buildApp>;

let openApp: App | undefined;

const createApp = (search: Search) => {
  const ask = () => Promise.reject(new Error('not used here'));

  const llmName = { provider: 'fake', model: 'fake-model' };

  openApp = buildApp({ logLevel: 'silent', llmName, ping: () => Promise.resolve(), search, ask });

  return openApp;
};

const createWorkingSearch = () => {
  const requests: SearchRequest[] = [];

  const search: Search = (request) => {
    requests.push(request);

    return Promise.resolve({ results: [RESULT], usage: USAGE });
  };

  return { search, requests };
};

const post = (app: App, payload: object) => {
  return app.inject({ method: 'POST', url: '/api/search', payload });
};

afterEach(async () => {
  await openApp?.close();
  openApp = undefined;
});

describe('POST /api/search', () => {
  it('answers with the results only, without the data for the log', async () => {
    const { search } = createWorkingSearch();

    const response = await post(createApp(search), { query: 'Who is on call?', limit: 3 });

    expect(response.statusCode).toBe(200);
    expect(response.json()).toEqual({ results: [RESULT] });
  });

  it('trims the query and asks for 5 results by default', async () => {
    const { search, requests } = createWorkingSearch();

    await post(createApp(search), { query: '  on call  ' });

    expect(requests).toEqual([{ query: 'on call', limit: 5 }]);
  });

  it.each([
    ['no query', {}],
    ['only spaces', { query: '   ' }],
    ['a query of 501 characters', { query: 'a'.repeat(501) }],
    ['a limit of 0', { query: 'a', limit: 0 }],
    ['a limit of 21', { query: 'a', limit: 21 }],
    ['a limit as text', { query: 'a', limit: '5' }],
    ['an unknown field', { query: 'a', model: 'other' }]
  ])('refuses %s with 400 and does not search', async (_name, payload) => {
    const { search, requests } = createWorkingSearch();

    const response = await post(createApp(search), payload);

    expect(response.statusCode).toBe(400);
    expect(response.json()).toMatchObject({ status: 400, code: 'BAD_REQUEST' });
    expect(requests).toEqual([]);
  });

  it('answers 503 without the reason when the provider fails', async () => {
    const app = createApp(() => Promise.reject(new SearchUnavailableError('quota of project 12345 is over')));

    const response = await post(app, { query: 'on call' });

    expect(response.statusCode).toBe(503);
    expect(response.json()).toEqual({
      status: 503,
      code: 'SEARCH_UNAVAILABLE',
      message: 'The search is not available right now. Try again later.'
    });
  });
});
