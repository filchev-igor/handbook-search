import Fastify, { type FastifyError, type FastifyReply, type FastifyRequest } from 'fastify';

import type { Config } from '@/config';
import { registerAskRoute } from '@/routes/ask';
import { registerHealthRoute } from '@/routes/health';
import { registerSearchRoute } from '@/routes/search';
import type { Ask } from '@/types/ask';
import type { ErrorBody } from '@/types/errors';
import type { LlmName } from '@/types/llm';
import { InvalidRequestError } from '@/types/request-errors';
import type { Search } from '@/types/search';
import { createErrorBody } from '@/utils/create-error-body';

const HTTP_NOT_FOUND = 404;
const HTTP_INTERNAL_ERROR = 500;
// The same names as server_name in apps/api-laravel/docker/nginx.conf.
const ALLOWED_HOSTNAMES = new Set(['localhost', '127.0.0.1']);

type AppOptions = {
  logLevel: Config['LOG_LEVEL'];
  /** Adds the model and its tokens to the last event of /api/ask; off unless asked for. */
  isUsageExposed?: boolean;
  /** For the log of an answer that nobody waited for. */
  llmName: LlmName;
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

/**
 * DNS rebinding: a website points its own name at 127.0.0.1, the browser then takes this API for a part of that website,
 * and neither CORS nor the local port protects it. The Host stays foreign.
 */
const checkRequestHost = (request: FastifyRequest) => {
  // Without the port: `localhost:5173` from the proxy of Vite is `localhost`.
  const hostname = request.hostname.toLowerCase();

  if (!ALLOWED_HOSTNAMES.has(hostname)) {
    const hostError = new InvalidRequestError('The Host of the request is not allowed');

    return Promise.reject(hostError);
  }

  // Fastify goes on when the promise of a hook is fulfilled.
  return Promise.resolve();
};

export const buildApp = ({ logLevel, isUsageExposed = false, llmName, ping, search, ask }: AppOptions) => {
  const app = Fastify({
    logger: { level: logLevel, redact: ['req.headers.authorization', 'req.headers.cookie'] }
  });

  // Only application/json is left: a website may send plain text or a form to this API without asking the browser first
  // (no CORS preflight), JSON it may not. Fastify answers 415 to every type without a parser.
  app.removeContentTypeParser('text/plain');
  app.setErrorHandler(handleRequestError);
  app.setNotFoundHandler(handleUnknownRoute);
  // The first step of every request, before its body is read; also for unknown routes.
  app.addHook('onRequest', checkRequestHost);
  registerHealthRoute({ app, ping });
  registerSearchRoute({ app, search });
  registerAskRoute({ app, ask, isUsageExposed, llmName });

  return app;
};
