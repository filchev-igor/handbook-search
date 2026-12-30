import { afterEach, describe, expect, it } from 'vitest';

import { closeApps, createApp } from '@/test-app';

const createFailingPing = () => {
  return async () => {
    await Promise.resolve();

    throw new Error('connect ECONNREFUSED 127.0.0.1:5432 password=secret-password');
  };
};

afterEach(closeApps);

describe('GET /api/health', () => {
  it('answers 200 with the database up when the ping works', async () => {
    const app = createApp();

    const response = await app.inject({ method: 'GET', url: '/api/health' });

    expect(response.statusCode).toBe(200);
    expect(response.json()).toEqual({ status: 'ok', database: 'up' });
  });

  it('answers 503 with the database down when the ping fails', async () => {
    const app = createApp({ ping: createFailingPing() });

    const response = await app.inject({ method: 'GET', url: '/api/health' });

    expect(response.statusCode).toBe(503);
    expect(response.json()).toEqual({ status: 'error', database: 'down' });
  });

  it('never sends the text of the database error', async () => {
    const app = createApp({ ping: createFailingPing() });

    const response = await app.inject({ method: 'GET', url: '/api/health' });

    expect(response.body).not.toContain('secret-password');
    expect(response.body).not.toContain('ECONNREFUSED');
  });
});
