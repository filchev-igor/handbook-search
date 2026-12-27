import { afterEach, describe, expect, it } from 'vitest';

import type { Search } from '@/types/search';

import { buildApp } from './app';

type App = ReturnType<typeof buildApp>;

let openApps: App[] = [];

const createUnusedSearch = (): Search => {
  return () => Promise.reject(new Error('not used here'));
};

const createApp = (ping: () => Promise<void>) => {
  const app = buildApp({ logLevel: 'silent', ping, search: createUnusedSearch() });

  openApps.push(app);

  return app;
};

const createWorkingPing = () => {
  return async () => {
    // The database answered.
  };
};

const createFailingPing = () => {
  return async () => {
    await Promise.resolve();

    throw new Error('connect ECONNREFUSED 127.0.0.1:5432 password=secret-password');
  };
};

afterEach(async () => {
  await Promise.all(openApps.map((app) => app.close()));
  openApps = [];
});

describe('GET /api/health', () => {
  it('answers 200 with the database up when the ping works', async () => {
    const app = createApp(createWorkingPing());

    const response = await app.inject({ method: 'GET', url: '/api/health' });

    expect(response.statusCode).toBe(200);
    expect(response.json()).toEqual({ status: 'ok', database: 'up' });
  });

  it('answers 503 with the database down when the ping fails', async () => {
    const app = createApp(createFailingPing());

    const response = await app.inject({ method: 'GET', url: '/api/health' });

    expect(response.statusCode).toBe(503);
    expect(response.json()).toEqual({ status: 'error', database: 'down' });
  });

  it('never sends the text of the database error', async () => {
    const app = createApp(createFailingPing());

    const response = await app.inject({ method: 'GET', url: '/api/health' });

    expect(response.body).not.toContain('secret-password');
    expect(response.body).not.toContain('ECONNREFUSED');
  });
});

describe('errors', () => {
  it('answers an unknown route with 404 in the error format', async () => {
    const app = createApp(createWorkingPing());

    const response = await app.inject({ method: 'GET', url: '/api/unknown' });

    expect(response.statusCode).toBe(404);
    expect(response.json()).toEqual({ status: 404, code: 'NOT_FOUND', message: 'This route does not exist.' });
  });

  it('turns an exception into a 500 without its message or stack', async () => {
    const app = createApp(createWorkingPing());

    app.get('/api/failing', async () => {
      await Promise.resolve();

      throw new Error('internal detail: secret-password');
    });

    const response = await app.inject({ method: 'GET', url: '/api/failing' });

    expect(response.statusCode).toBe(500);
    expect(response.json()).toEqual({
      status: 500,
      code: 'INTERNAL_ERROR',
      message: 'Something went wrong on the server.'
    });
    expect(response.body).not.toContain('secret-password');
  });

  it('keeps the status of a client error such as a broken JSON body', async () => {
    const app = createApp(createWorkingPing());

    app.post('/api/echo', async () => {
      await Promise.resolve();

      return { isReceived: true };
    });

    const response = await app.inject({
      method: 'POST',
      url: '/api/echo',
      headers: { 'content-type': 'application/json' },
      payload: '{"question":'
    });

    expect(response.statusCode).toBe(400);
    expect(response.json()).toMatchObject({ status: 400, code: 'BAD_REQUEST' });
  });
});
