import { afterEach, describe, expect, it, vi } from 'vitest';

import { collectValues } from '@/utils/collect-values';

import { postForStream } from './post-for-stream';
import { type PreparedAnswer, startTestServer, type TestServer } from './test-server';

const SUCCESS: PreparedAnswer = { status: 200, body: 'answer' };
const STUCK: PreparedAnswer = { status: 200, body: 'answer', isLeftOpen: true };
const RATE_LIMITED: PreparedAnswer = { status: 429, body: 'slow down' };
const OVERLOADED: PreparedAnswer = { status: 503, body: 'overloaded' };

type CallOverrides = {
  silenceTimeoutMs?: number;
  signal?: AbortSignal;
};

let server: TestServer | undefined;

const startServer = async (answers: PreparedAnswer[]) => {
  server = await startTestServer(answers);

  return server;
};

const openStream = (testServer: TestServer, overrides: CallOverrides = {}) => {
  return postForStream({ url: testServer.url, body: {}, silenceTimeoutMs: 2_000, retryDelayMs: 1, ...overrides });
};

const readText = async (parts: AsyncIterable<Uint8Array>) => {
  const bytes = await collectValues(parts);

  return Buffer.concat(bytes).toString();
};

afterEach(async () => {
  await server?.close();
  server = undefined;
});

describe('postForStream', () => {
  it('repeats the call after 429 and 5xx, before the first part', async () => {
    const testServer = await startServer([RATE_LIMITED, OVERLOADED, SUCCESS]);

    await expect(readText(openStream(testServer))).resolves.toBe('answer');
    expect(testServer.requests).toHaveLength(3);
  });

  it('does not repeat a refused request and keeps the reason', async () => {
    const testServer = await startServer([{ status: 400, body: 'bad input' }, SUCCESS]);

    await expect(readText(openStream(testServer))).rejects.toMatchObject({ status: 400, message: /bad input/ });
    expect(testServer.requests).toHaveLength(1);
  });

  it('stops when the service does not start to answer in time', async () => {
    const testServer = await startServer([]);

    await expect(readText(openStream(testServer, { silenceTimeoutMs: 100 }))).rejects.toMatchObject({
      name: 'UpstreamError',
      message: /in time/
    });
  });

  it('stops when the service goes silent in the middle, and does not repeat', async () => {
    const testServer = await startServer([STUCK, SUCCESS]);

    await expect(readText(openStream(testServer, { silenceTimeoutMs: 100 }))).rejects.toMatchObject({
      name: 'UpstreamError',
      message: /in time/
    });
    expect(testServer.requests).toHaveLength(1);
  });

  it('does not count the time when the reader itself is slow', async () => {
    const testServer = await startServer([SUCCESS]);
    const parts = openStream(testServer, { silenceTimeoutMs: 200 });

    await parts.next();
    await new Promise((resolve) => setTimeout(resolve, 300));

    await expect(parts.next()).resolves.toMatchObject({ done: true });
  });

  it('closes the connection when the caller cancels in the middle', async () => {
    const testServer = await startServer([STUCK]);
    const controller = new AbortController();
    const parts = openStream(testServer, { signal: controller.signal });

    await parts.next();

    const rejection = expect(parts.next()).rejects.toMatchObject({ name: 'AbortError' });

    controller.abort();
    await rejection;
    await vi.waitFor(() => {
      expect(testServer.abandonedUrls).toHaveLength(1);
    });
  });

  it('closes the connection when the reader stops early', async () => {
    const testServer = await startServer([STUCK]);
    const parts = openStream(testServer);

    await parts.next();
    await parts.return();

    await vi.waitFor(() => {
      expect(testServer.abandonedUrls).toHaveLength(1);
    });
  });
});
