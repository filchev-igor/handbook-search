import { afterEach, describe, expect, it } from 'vitest';

import { buildApp } from './app';

type App = ReturnType<typeof buildApp>;

let openApps: App[] = [];

const failUnusedService = () => {
  return Promise.reject(new Error('not used here'));
};

const createApp = (ping: () => Promise<void>) => {
  const llmName = { provider: 'fake', model: 'fake-model' };
  const app = buildApp({ logLevel: 'silent', llmName, ping, search: failUnusedService, ask: failUnusedService });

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

describe('the Host of a request', () => {
  it.each(['localhost', 'localhost:5173', '127.0.0.1:3000', 'LOCALHOST'])('is accepted when it is %s', async (host) => {
    const app = createApp(createWorkingPing());

    const response = await app.inject({ method: 'GET', url: '/api/health', headers: { host } });

    expect(response.statusCode).toBe(200);
  });

  it.each(['evil.example', 'evil.example:3000', 'localhost.evil.example', '127.0.0.1.evil.example'])(
    'is refused with 400 when it is %s',
    async (host) => {
      const app = createApp(createWorkingPing());

      const response = await app.inject({ method: 'GET', url: '/api/health', headers: { host } });

      expect(response.statusCode).toBe(400);
      expect(response.json()).toEqual({ status: 400, code: 'BAD_REQUEST', message: 'The request is not valid.' });
    }
  );

  it('is checked before a paid search starts', async () => {
    const app = createApp(createWorkingPing());

    // The search of this app always fails with a 500, so a 400 means that it was not called.
    const response = await app.inject({
      method: 'POST',
      url: '/api/search',
      headers: { host: 'evil.example' },
      payload: { query: 'Who is on call?' }
    });

    expect(response.statusCode).toBe(400);
  });

  it('is checked for an unknown route too', async () => {
    const app = createApp(createWorkingPing());

    const response = await app.inject({ method: 'GET', url: '/api/unknown', headers: { host: 'evil.example' } });

    expect(response.statusCode).toBe(400);
  });
});

describe('the Content-Type of a request', () => {
  const contentTypes = [
    'text/plain',
    'application/x-www-form-urlencoded',
    'multipart/form-data; boundary=a',
    'application/vnd.api+json'
  ];
  const requests = ['/api/search', '/api/ask'].flatMap((url) => contentTypes.map((contentType) => [url, contentType]));

  // The search and the answer of this app always fail with a 500, so a 415 means that they were not called.
  it.each(requests)('is refused by %s with 415 when it is %s', async (url, contentType) => {
    const app = createApp(createWorkingPing());

    const response = await app.inject({
      method: 'POST',
      url,
      headers: { 'content-type': contentType },
      payload: '{"query":"on call"}'
    });

    expect(response.statusCode).toBe(415);
    expect(response.json()).toEqual({ status: 415, code: 'BAD_REQUEST', message: 'The request is not valid.' });
  });

  it('is accepted when it is application/json with a charset', async () => {
    const app = createApp(createWorkingPing());

    const response = await app.inject({
      method: 'POST',
      url: '/api/search',
      headers: { 'content-type': 'Application/JSON; charset=utf-8' },
      payload: '{}'
    });

    expect(response.statusCode).toBe(400);
  });

  it('is refused with 415 when a body has none', async () => {
    const app = createApp(createWorkingPing());

    const response = await app.inject({ method: 'POST', url: '/api/search', payload: '{"query":"on call"}' });

    expect(response.statusCode).toBe(415);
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
