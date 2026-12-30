import { afterEach, describe, expect, it } from 'vitest';

import { startTestServer, type TestServer } from '@/clients/test-server';

import { createAnswerClient } from './answer-client';

const USAGE = { provider: 'gemini', model: 'model-a', promptVersion: 'v1', inputTokens: 9, outputTokens: 4 };
const DONE = { isCovered: true, isCutOff: false, sources: [{ title: 'Page', url: 'https://example.com/a' }] };

let server: TestServer | undefined;

const formatEvents = (events: object[]) => {
  return events.map((event) => `event: any\ndata: ${JSON.stringify(event)}\n\n`).join('');
};

const askWith = async (status: number, body: string) => {
  server = await startTestServer([{ status, body }]);

  return createAnswerClient(server.url).askQuestion('Who?');
};

afterEach(async () => {
  await server?.close();
  server = undefined;
});

describe('createAnswerClient', () => {
  it('joins the text and returns the last event with the times', async () => {
    const body = formatEvents([{ text: 'The ' }, { text: 'manager.' }, { ...DONE, usage: USAGE }]);
    const answer = await askWith(200, body);

    expect(answer).toMatchObject({ text: 'The manager.', isCovered: true, usage: USAGE });
    expect(answer.firstTextMs).toBeLessThanOrEqual(answer.totalMs);
    expect(server?.requests).toMatchObject([{ url: '/api/ask', body: { question: 'Who?' } }]);
  });

  it('has no time of the first text for a refusal', async () => {
    const body = formatEvents([{ ...DONE, isCovered: false, sources: [], usage: null }]);

    await expect(askWith(200, body)).resolves.toMatchObject({ text: '', firstTextMs: null, usage: null });
  });

  it.each([
    ['an error event', 200, formatEvents([{ status: 503, code: 'ANSWER_UNAVAILABLE', message: 'Later.' }]), /Later/],
    ['a stream without an end', 200, formatEvents([{ text: 'The ' }]), /without a last event/],
    ['a server that hides the usage', 200, formatEvents([DONE]), /./],
    ['an error before the stream', 503, '{"code":"SEARCH_UNAVAILABLE"}', /503.*SEARCH_UNAVAILABLE/]
  ])('fails on %s', async (...[, status, body, message]) => {
    await expect(askWith(status, body)).rejects.toThrow(message);
  });
});
