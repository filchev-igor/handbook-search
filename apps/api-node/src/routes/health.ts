import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';

import { checkHealth } from '@/services/health';

const HTTP_OK = 200;
const HTTP_SERVICE_UNAVAILABLE = 503;

type HealthRouteOptions = {
  app: FastifyInstance;
  ping: () => Promise<void>;
};

export const registerHealthRoute = ({ app, ping }: HealthRouteOptions) => {
  const handleHealthRequest = async (request: FastifyRequest, reply: FastifyReply) => {
    const logFailure = (error: unknown) => {
      request.log.warn({ err: error }, 'database health check failed');
    };

    const report = await checkHealth(ping, logFailure);
    const statusCode = report.status === 'ok' ? HTTP_OK : HTTP_SERVICE_UNAVAILABLE;

    return reply.code(statusCode).send(report);
  };

  app.get('/api/health', handleHealthRequest);
};
