import { afterEach, describe, expect, it } from 'vitest';

import { closeApps, createApp } from './test-app';

afterEach(closeApps);

describe('the Host of a request', () => {
  it.each(['localhost', 'localhost:5173', '127.0.0.1:3000', 'LOCALHOST'])('is accepted when it is %s', async (host) => {
    const app = createApp();

    const response = await app.inject({ method: 'GET', url: '/api/health', headers: { host } });

    expect(response.statusCode).toBe(200);
  });

  it.each(['evil.example', 'evil.example:3000', 'localhost.evil.example', '127.0.0.1.evil.example'])(
    'is refused with 400 when it is %s',
    async (host) => {
      const app = createApp();

      const response = await app.inject({ method: 'GET', url: '/api/health', headers: { host } });

      expect(response.statusCode).toBe(400);
      expect(response.json()).toEqual({ status: 400, code: 'BAD_REQUEST', message: 'The request is not valid.' });
    }
  );

  it('is accepted only when it is in the list of the config', async () => {
    const app = createApp({ allowedHostnames: ['handbook.example.com'] });

    const accepted = await app.inject({ method: 'GET', url: '/api/health', headers: { host: 'handbook.example.com' } });
    const refused = await app.inject({ method: 'GET', url: '/api/health', headers: { host: 'localhost' } });

    expect([accepted.statusCode, refused.statusCode]).toEqual([200, 400]);
  });

  it('is checked before a paid search starts', async () => {
    const app = createApp();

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
    const app = createApp();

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
    const app = createApp();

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
    const app = createApp();

    const response = await app.inject({
      method: 'POST',
      url: '/api/search',
      headers: { 'content-type': 'Application/JSON; charset=utf-8' },
      payload: '{}'
    });

    expect(response.statusCode).toBe(400);
  });

  it('is refused with 415 when a body has none', async () => {
    const app = createApp();

    const response = await app.inject({ method: 'POST', url: '/api/search', payload: '{"query":"on call"}' });

    expect(response.statusCode).toBe(415);
  });
});

describe('the id of a request', () => {
  const receivedId = '4f1c9a0b7d2e4c6f8a1b3c5d7e9f0a2b';

  it.each([
    { name: 'a success', url: '/api/health', host: 'localhost', status: 200 },
    { name: 'an unknown route', url: '/api/unknown', host: 'localhost', status: 404 },
    { name: 'a foreign Host', url: '/api/health', host: 'evil.example', status: 400 }
  ])('comes back in the answer to $name', async ({ url, host, status }) => {
    const app = createApp();

    const response = await app.inject({ method: 'GET', url, headers: { host, 'x-request-id': receivedId } });

    expect(response.statusCode).toBe(status);
    expect(response.headers['x-request-id']).toBe(receivedId);
  });

  it('is replaced when the client sends something else', async () => {
    const app = createApp();

    const response = await app.inject({
      method: 'GET',
      url: '/api/health',
      headers: { 'x-request-id': '{"level":50}' }
    });

    expect(response.headers['x-request-id']).toMatch(/^[0-9a-f-]{36}$/);
  });

  it('is in every log line of the request', async () => {
    const app = createApp();

    app.get('/api/log-fields', (request) => {
      // The logger is pino; the type of Fastify names only the methods that every logger has.
      const logger = request.log as unknown as { bindings: () => object };

      return Promise.resolve(logger.bindings());
    });

    const response = await app.inject({
      method: 'GET',
      url: '/api/log-fields',
      headers: { 'x-request-id': receivedId }
    });

    expect(response.json()).toMatchObject({ requestId: receivedId });
  });
});

describe('errors', () => {
  it('answers an unknown route with 404 in the error format', async () => {
    const app = createApp();

    const response = await app.inject({ method: 'GET', url: '/api/unknown' });

    expect(response.statusCode).toBe(404);
    expect(response.json()).toEqual({ status: 404, code: 'NOT_FOUND', message: 'This route does not exist.' });
  });

  it('turns an exception into a 500 without its message or stack', async () => {
    const app = createApp();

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
    const app = createApp();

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
