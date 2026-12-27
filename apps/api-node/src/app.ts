import Fastify, { type FastifyError, type FastifyReply, type FastifyRequest } from 'fastify';

import type { Config } from '@/config';
import { registerHealthRoute } from '@/routes/health';
import { registerSearchRoute } from '@/routes/search';
import type { ErrorBody } from '@/types/errors';
import { SearchUnavailableError } from '@/types/request-errors';
import type { Search } from '@/types/search';

const HTTP_BAD_REQUEST = 400;
const HTTP_NOT_FOUND = 404;
const HTTP_INTERNAL_ERROR = 500;
const HTTP_SERVICE_UNAVAILABLE = 503;
const CLIENT_ERROR_MAX = 499;

type AppOptions = {
  logLevel: Config['LOG_LEVEL'];
  ping: () => Promise<void>;
  search: Search;
};

const createErrorBody = (error: FastifyError): ErrorBody => {
  const statusCode = error.statusCode ?? HTTP_INTERNAL_ERROR;
  const isClientError = statusCode >= HTTP_BAD_REQUEST && statusCode <= CLIENT_ERROR_MAX;

  if (error instanceof SearchUnavailableError) {
    return {
      status: HTTP_SERVICE_UNAVAILABLE,
      code: 'SEARCH_UNAVAILABLE',
      message: 'The search is not available right now. Try again later.'
    };
  }

  // A client error keeps its status; anything else is a 500 with no detail of the exception.
  if (isClientError) {
    return { status: statusCode, code: 'BAD_REQUEST', message: 'The request is not valid.' };
  }

  return { status: HTTP_INTERNAL_ERROR, code: 'INTERNAL_ERROR', message: 'Something went wrong on the server.' };
};

// eslint-disable-next-line max-params -- Fastify's error handler signature, not ours
const handleRequestError = (error: FastifyError, request: FastifyRequest, reply: FastifyReply) => {
  const errorBody = createErrorBody(error);

  if (errorBody.status >= HTTP_INTERNAL_ERROR) {
    request.log.error({ err: error }, 'request failed');
  }

  return reply.code(errorBody.status).send(errorBody);
};

const handleUnknownRoute = (_request: FastifyRequest, reply: FastifyReply) => {
  const errorBody: ErrorBody = { status: HTTP_NOT_FOUND, code: 'NOT_FOUND', message: 'This route does not exist.' };

  return reply.code(HTTP_NOT_FOUND).send(errorBody);
};

export const buildApp = ({ logLevel, ping, search }: AppOptions) => {
  const app = Fastify({
    logger: { level: logLevel, redact: ['req.headers.authorization', 'req.headers.cookie'] }
  });

  app.setErrorHandler(handleRequestError);
  app.setNotFoundHandler(handleUnknownRoute);
  registerHealthRoute({ app, ping });
  registerSearchRoute({ app, search });

  return app;
};
