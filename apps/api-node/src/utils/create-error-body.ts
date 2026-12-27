import type { ErrorBody } from '@/types/errors';
import { AnswerUnavailableError, SearchUnavailableError } from '@/types/request-errors';

const HTTP_BAD_REQUEST = 400;
const HTTP_INTERNAL_ERROR = 500;
const HTTP_SERVICE_UNAVAILABLE = 503;
const CLIENT_ERROR_MAX = 499;

const readStatusCode = (error: unknown) => {
  const hasStatusCode = error instanceof Error && 'statusCode' in error && typeof error.statusCode === 'number';

  return hasStatusCode ? Number(error.statusCode) : HTTP_INTERNAL_ERROR;
};

/** What the client may know about an error: a fixed message per kind, never the text of the exception. */
export const createErrorBody = (error: unknown): ErrorBody => {
  const statusCode = readStatusCode(error);
  const isClientError = statusCode >= HTTP_BAD_REQUEST && statusCode <= CLIENT_ERROR_MAX;

  if (error instanceof SearchUnavailableError) {
    return {
      status: HTTP_SERVICE_UNAVAILABLE,
      code: 'SEARCH_UNAVAILABLE',
      message: 'The search is not available right now. Try again later.'
    };
  }

  if (error instanceof AnswerUnavailableError) {
    return {
      status: HTTP_SERVICE_UNAVAILABLE,
      code: 'ANSWER_UNAVAILABLE',
      message: 'The answer is not available right now. Try again later.'
    };
  }

  // A client error keeps its status; anything else is a 500 with no detail of the exception.
  if (isClientError) {
    return { status: statusCode, code: 'BAD_REQUEST', message: 'The request is not valid.' };
  }

  return { status: HTTP_INTERNAL_ERROR, code: 'INTERNAL_ERROR', message: 'Something went wrong on the server.' };
};
