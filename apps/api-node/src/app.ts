import Fastify, { type FastifyError, type FastifyReply, type FastifyRequest } from 'fastify';

import type { Config } from '@/config';
import { registerAskRoute } from '@/routes/ask';
import { registerHealthRoute } from '@/routes/health';
import { registerSearchRoute } from '@/routes/search';
import type { Ask } from '@/types/ask';
import type { ErrorBody } from '@/types/errors';
import type { Search } from '@/types/search';
import { createErrorBody } from '@/utils/create-error-body';

const HTTP_NOT_FOUND = 404;
const HTTP_INTERNAL_ERROR = 500;

type AppOptions = {
  logLevel: Config['LOG_LEVEL'];
  /** Adds the model and its tokens to the last event of /api/ask; off unless asked for. */
  isUsageExposed?: boolean;
  ping: () => Promise<void>;
  search: Search;
  ask: Ask;
};

// eslint-disable-next-line max-params -- Fastify's error handler signature, not ours
const handleRequestError = (error: FastifyError, request: FastifyRequest, reply: FastifyReply) => {
  const errorBody = createErrorBody(error);
  const isClientGone = reply.raw.destroyed;

  if (isClientGone) {
    // The client left and we stopped the work: not a failure, and nobody reads the answer.
    request.log.info('client left before the answer');
  } else if (errorBody.status >= HTTP_INTERNAL_ERROR) {
    request.log.error({ err: error }, 'request failed');
  }

  return reply.code(errorBody.status).send(errorBody);
};

const handleUnknownRoute = (_request: FastifyRequest, reply: FastifyReply) => {
  const errorBody: ErrorBody = { status: HTTP_NOT_FOUND, code: 'NOT_FOUND', message: 'This route does not exist.' };

  return reply.code(HTTP_NOT_FOUND).send(errorBody);
};

export const buildApp = ({ logLevel, isUsageExposed = false, ping, search, ask }: AppOptions) => {
  const app = Fastify({
    logger: { level: logLevel, redact: ['req.headers.authorization', 'req.headers.cookie'] }
  });

  app.setErrorHandler(handleRequestError);
  app.setNotFoundHandler(handleUnknownRoute);
  registerHealthRoute({ app, ping });
  registerSearchRoute({ app, search });
  registerAskRoute({ app, ask, isUsageExposed });

  return app;
};
