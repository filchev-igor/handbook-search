// `pnpm test:contract`: the same requests to api-node (started here) and to the running api-laravel, on the test database
// and with fake providers (README.md). Both answers must be the one the contract asks for, so they are also equal.
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { assembleApp } from '@/assemble-app';
import { createEmbedder } from '@/clients/create-embedder';
import { parseConfig } from '@/config';
import { createDatabaseConnection } from '@/db/client';
import { findTestDatabaseUrl } from '@/db/test-database';

import { type ApiRequest, sendRequest } from './read-answer';
import { ACCEPTED_TEXTS, createJsonPost, INVALID_CASES, TEXT_ENDPOINTS } from './request-cases';
import { ANSWER_SOURCES, createExpectedResults, loadPages, removePages } from './test-pages';

const LARAVEL_URL = process.env.LARAVEL_API_URL ?? 'http://127.0.0.1:8000';
const LOCAL_HOST = '127.0.0.1';
const JSON_TYPE = 'application/json';

const ERROR_BODIES = {
  400: { status: 400, code: 'BAD_REQUEST', message: 'The request is not valid.' },
  404: { status: 404, code: 'NOT_FOUND', message: 'This route does not exist.' },
  415: { status: 415, code: 'BAD_REQUEST', message: 'The request is not valid.' }
};

const ANSWERED = {
  tokenEventNames: ['token'],
  text: 'The support manager of the week is on call.',
  lastEvent: { name: 'done', content: { isCovered: true, isCutOff: false, sources: ANSWER_SOURCES } }
};

const NOT_COVERED = {
  tokenEventNames: [],
  text: '',
  lastEvent: { name: 'done', content: { isCovered: false, isCutOff: false, sources: [] } }
};

const testDatabaseUrl = findTestDatabaseUrl(process.env);

if (!testDatabaseUrl) {
  throw new Error('The contract test needs TEST_DATABASE_URL (see README.md)');
}

// Only these settings: without the keys of the real providers api-node cannot make a paid call.
const config = parseConfig({
  DATABASE_URL: testDatabaseUrl,
  LOG_LEVEL: 'silent',
  EMBEDDING_PROVIDER: 'fake',
  LLM_PROVIDER: 'fake'
});
const connection = createDatabaseConnection(config.DATABASE_URL);
const app = assembleApp(config);
let nodeUrl = '';

const askBoth = async (request: ApiRequest) => {
  const [node, laravel] = await Promise.all([
    sendRequest({ baseUrl: nodeUrl, request }),
    sendRequest({ baseUrl: LARAVEL_URL, request })
  ]);

  return { node, laravel };
};

const createSearchBody = () => {
  return { results: createExpectedResults((score, digits) => expect.closeTo(score, digits)) };
};

/** A Laravel on the real providers would be asked paid questions: one search tells which one it is, before the rest. */
const checkLaravelSetup = async () => {
  const request = createJsonPost({ path: '/api/search', body: '{"query":"on call"}' });
  const { body } = await sendRequest({ baseUrl: LARAVEL_URL, request });

  if (!JSON.stringify(body).includes('example.com')) {
    throw new Error('api-laravel does not use the fake providers and the test database (see README.md)');
  }
};

beforeAll(async () => {
  const { embeddingModel } = createEmbedder(config);

  await loadPages({ database: connection.database, embeddingModel });
  await checkLaravelSetup();
  nodeUrl = await app.listen({ host: LOCAL_HOST, port: 0 });
});

afterAll(async () => {
  await removePages(connection.database);
  await connection.close();
  await app.close();
});

describe('both backends', () => {
  it('say that they and the database work', async () => {
    const answer = { status: 200, mediaType: JSON_TYPE, body: { status: 'ok', database: 'up' } };

    expect(await askBoth({ method: 'GET', path: '/api/health' })).toEqual({ node: answer, laravel: answer });
  });

  it.each([
    { name: 'without a limit', body: '{"query":"Who is on call?"}', count: 5 },
    { name: 'with a limit', body: '{"query":"Who is on call?","limit":3}', count: 3 },
    { name: 'with the limit 3.0, which is a whole number in JSON', body: '{"query":"on call","limit":3.0}', count: 3 }
  ])('find the same parts with the same scores $name', async ({ body, count }) => {
    const { results } = createSearchBody();
    const answer = { status: 200, mediaType: JSON_TYPE, body: { results: results.slice(0, count) } };
    const { node, laravel } = await askBoth(createJsonPost({ path: '/api/search', body }));

    expect({ node, laravel }).toEqual({ node: answer, laravel: answer });
    // To the last digit, not only close to the expected one.
    expect(laravel).toEqual(node);
  });

  it.each(ACCEPTED_TEXTS)('accept a text $name', async ({ text }) => {
    const [searchRequest, askRequest] = TEXT_ENDPOINTS.map(({ path, field }) => {
      return createJsonPost({ path, body: JSON.stringify({ [field]: text }) });
    }) as [ApiRequest, ApiRequest];
    const [searched, answered] = await Promise.all([askBoth(searchRequest), askBoth(askRequest)]);
    const searchAnswer = { status: 200, mediaType: JSON_TYPE, body: createSearchBody() };
    const askAnswer = { status: 200, mediaType: 'text/event-stream', body: ANSWERED };

    expect(searched).toEqual({ node: searchAnswer, laravel: searchAnswer });
    expect(answered).toEqual({ node: askAnswer, laravel: askAnswer });
  });

  it('say that a question is not covered', async () => {
    const request = createJsonPost({ path: '/api/ask', body: '{"question":"How do I bake bread?"}' });
    const answer = { status: 200, mediaType: 'text/event-stream', body: NOT_COVERED };

    expect(await askBoth(request)).toEqual({ node: answer, laravel: answer });
  });

  it.each(INVALID_CASES)('refuse with $status: $name', async ({ status, method, path, contentType, body }) => {
    const answer = { status, mediaType: JSON_TYPE, body: ERROR_BODIES[status] };
    const request = {
      method,
      path,
      ...(contentType === undefined ? {} : { contentType }),
      ...(body === undefined ? {} : { body })
    };

    expect(await askBoth(request)).toEqual({ node: answer, laravel: answer });
  });
});
