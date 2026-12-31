// Over a real connection: `app.inject` has none, so nothing would be open when the app stops.
import { setTimeout as sleep } from 'node:timers/promises';

import { afterEach, describe, expect, it, vi } from 'vitest';

import { stopApp } from './stop-app';
import { closeApps, createApp } from './test-app';

const SHORT_WORK_MS = 100;
const LONG_LIMIT_MS = 5_000;
const SHORT_LIMIT_MS = 50;

afterEach(closeApps);

/** Starts a server with one route and a request to it; resolves when the request has reached the route. */
const openRequest = async (work: () => Promise<unknown>) => {
  const app = createApp();
  const handleRequest = vi.fn(async () => {
    await work();

    return { isFinished: true };
  });

  app.get('/api/work', handleRequest);

  const address = await app.listen({ host: '127.0.0.1', port: 0 });
  const url = `${address}/api/work`;
  const answer = fetch(url);
  // Seen by the test later; without a handler a cut connection would be an unhandled rejection.
  const outcome = answer.then(
    async (response) => (await response.json()) as unknown,
    () => 'connection closed'
  );

  await vi.waitFor(() => {
    expect(handleRequest).toHaveBeenCalled();
  });

  return { app, outcome };
};

describe('stopApp', () => {
  it('lets an open request finish', async () => {
    const { app, outcome } = await openRequest(() => sleep(SHORT_WORK_MS));

    await stopApp({ app, timeoutMs: LONG_LIMIT_MS });

    expect(await outcome).toEqual({ isFinished: true });
  });

  it('closes the connection of a request that takes longer than the limit', async () => {
    const neverFinishedWork = () => new Promise(() => undefined);
    const { app, outcome } = await openRequest(neverFinishedWork);

    await stopApp({ app, timeoutMs: SHORT_LIMIT_MS });

    expect(await outcome).toBe('connection closed');
  });
});
