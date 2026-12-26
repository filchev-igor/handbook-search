import type { FastifyInstance } from 'fastify';

import { checkHealth } from '@/services/health';

const HTTP_OK = 200;
const HTTP_SERVICE_UNAVAILABLE = 503;

type HealthRouteOptions = {
  ping: () => Promise<void>;
};

export const registerHealthRoute = (app: FastifyInstance, { ping }: HealthRouteOptions) => {
  app.get('/api/health', async (request, reply) => {
    const logFailure = (error: unknown) => {
      request.log.warn({ err: error }, 'database health check failed');
    };

    const report = await checkHealth(ping, logFailure);
    const statusCode = report.status === 'ok' ? HTTP_OK : HTTP_SERVICE_UNAVAILABLE;

    return reply.code(statusCode).send(report);
  });
};
