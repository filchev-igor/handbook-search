import type { IncomingMessage } from 'node:http';

import Fastify, { type FastifyError, type FastifyReply, type FastifyRequest, LogController } from 'fastify';

import type { Config } from '@/config';
import { registerAskRoute } from '@/routes/ask';
import { registerHealthRoute } from '@/routes/health';
import { registerSearchRoute } from '@/routes/search';
import type { LoggedAsk } from '@/types/ask';
import type { ErrorBody } from '@/types/errors';
import type { LlmName } from '@/types/llm';
import { InvalidRequestError } from '@/types/request-errors';
import type { Search } from '@/types/search';
import { chooseRequestId } from '@/utils/choose-request-id';
import { createErrorBody } from '@/utils/create-error-body';

const HTTP_NOT_FOUND = 404;
const HTTP_INTERNAL_ERROR = 500;
const REQUEST_ID_HEADER = 'x-request-id';
// The same name as in the logs of Nginx and Laravel, so one search finds the lines of all three.
const REQUEST_ID_LOG_FIELD = 'requestId';

type AppOptions = {
  /** Without ports, in lower case. */
  allowedHostnames: Config['ALLOWED_HOSTNAMES'];
  logLevel: Config['LOG_LEVEL'];
  /** Adds the model and its tokens to the last event of /api/ask; off unless asked for. */
  isUsageExposed?: boolean;
  /** For the log of an answer that nobody waited for. */
  llmName: LlmName;
  ping: () => Promise<void>;
  search: Search;
  ask: LoggedAsk;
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

const readRequestId = (request: IncomingMessage) => {
  return chooseRequestId(request.headers[REQUEST_ID_HEADER]);
};

const addRequestId = (request: FastifyRequest, reply: FastifyReply) => {
  reply.header(REQUEST_ID_HEADER, request.id);

  return Promise.resolve();
};

/**
 * DNS rebinding: a website points its own name at 127.0.0.1, the browser then takes this API for a part of that website,
 * and neither CORS nor the local port protects it. The Host stays foreign.
 */
const createHostCheck = (allowedHostnames: string[]) => {
  return (request: FastifyRequest) => {
    // Without the port: `localhost:5173` from the proxy of Vite is `localhost`.
    const hostname = request.hostname.toLowerCase();

    if (!allowedHostnames.includes(hostname)) {
      const hostError = new InvalidRequestError('The Host of the request is not allowed');

      return Promise.reject(hostError);
    }

    // Fastify goes on when the promise of a hook is fulfilled.
    return Promise.resolve();
  };
};

export const buildApp = ({
  allowedHostnames,
  logLevel,
  isUsageExposed = false,
  llmName,
  ping,
  search,
  ask
}: AppOptions) => {
  const checkRequestHost = createHostCheck(allowedHostnames);
  const logController = new LogController({ requestIdLogLabel: REQUEST_ID_LOG_FIELD });
  const app = Fastify({
    logger: { level: logLevel, redact: ['req.headers.authorization', 'req.headers.cookie'] },
    logController,
    // Not `requestIdHeader`: it takes any text of the client as the id.
    genReqId: readRequestId
  });

  // Only application/json is left: a website may send plain text or a form to this API without asking the browser first
  // (no CORS preflight), JSON it may not. Fastify answers 415 to every type without a parser.
  app.removeContentTypeParser('text/plain');
  app.setErrorHandler(handleRequestError);
  app.setNotFoundHandler(handleUnknownRoute);
  // Before the check of the Host, so a refused request has its id too.
  app.addHook('onRequest', addRequestId);
  // Before the body is read; also for unknown routes.
  app.addHook('onRequest', checkRequestHost);
  registerHealthRoute({ app, ping });
  registerSearchRoute({ app, search });
  registerAskRoute({ app, ask, isUsageExposed, llmName });

  return app;
};
