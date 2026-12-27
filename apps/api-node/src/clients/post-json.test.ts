import { afterEach, describe, expect, it, vi } from 'vitest';

import { postJson } from './post-json';
import { type PreparedAnswer, startTestServer, type TestServer } from './test-server';

const SUCCESS: PreparedAnswer = { status: 200, body: '{"isDone":true}' };
const RATE_LIMITED: PreparedAnswer = { status: 429, body: '{"error":"slow down"}' };
const OVERLOADED: PreparedAnswer = { status: 503, body: '{"error":"overloaded"}' };

type CallOverrides = {
  timeoutMs?: number;
  retryDelayMs?: number;
  signal?: AbortSignal;
};

let server: TestServer | undefined;

const startServer = async (answers: PreparedAnswer[]) => {
  server = await startTestServer(answers);

  return server;
};

const callServer = (testServer: TestServer, overrides: CallOverrides = {}) => {
  return postJson({ url: testServer.url, body: { question: 'q' }, timeoutMs: 2_000, retryDelayMs: 1, ...overrides });
};

afterEach(async () => {
  await server?.close();
  server = undefined;
});

describe('postJson', () => {
  it('returns the parsed answer', async () => {
    const testServer = await startServer([SUCCESS]);

    await expect(callServer(testServer)).resolves.toEqual({ isDone: true });
    expect(testServer.requests[0]?.body).toEqual({ question: 'q' });
  });

  it('repeats the call after 429 and 5xx', async () => {
    const testServer = await startServer([RATE_LIMITED, OVERLOADED, SUCCESS]);

    await expect(callServer(testServer)).resolves.toEqual({ isDone: true });
    expect(testServer.requests).toHaveLength(3);
  });

  it('gives up after four attempts and keeps the status', async () => {
    const testServer = await startServer([OVERLOADED, OVERLOADED, OVERLOADED, OVERLOADED, SUCCESS]);

    await expect(callServer(testServer)).rejects.toMatchObject({ name: 'UpstreamError', status: 503 });
    expect(testServer.requests).toHaveLength(4);
  });

  it('does not repeat a refused request', async () => {
    const testServer = await startServer([{ status: 400, body: '{"error":"bad input"}' }, SUCCESS]);

    await expect(callServer(testServer)).rejects.toMatchObject({ status: 400, message: /bad input/ });
    expect(testServer.requests).toHaveLength(1);
  });

  it('stops at the time limit and does not repeat', async () => {
    const testServer = await startServer([]);

    await expect(callServer(testServer, { timeoutMs: 100 })).rejects.toMatchObject({
      name: 'UpstreamError',
      status: null,
      message: /in time/
    });
    expect(testServer.requests).toHaveLength(1);
  });

  it('stops waiting for the next attempt when the caller cancels', async () => {
    const testServer = await startServer([RATE_LIMITED, SUCCESS]);
    const controller = new AbortController();
    const call = callServer(testServer, { retryDelayMs: 60_000, signal: controller.signal });
    const rejection = expect(call).rejects.toMatchObject({ name: 'AbortError' });

    await vi.waitFor(() => {
      expect(testServer.requests).toHaveLength(1);
    });
    controller.abort();

    await rejection;
    expect(testServer.requests).toHaveLength(1);
  });

  it('reports an answer that is not JSON', async () => {
    const testServer = await startServer([{ status: 200, body: '<html>' }]);

    await expect(callServer(testServer)).rejects.toMatchObject({ name: 'UpstreamError', message: /invalid JSON/ });
  });
});
