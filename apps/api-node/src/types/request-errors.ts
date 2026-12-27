/** The body of a request does not match the contract. The error handler turns it into a 400. */
export class InvalidRequestError extends Error {
  override name = 'InvalidRequestError';

  readonly statusCode = 400;
}

/** The model failed before the end of its answer. The stream ends with an error event. */
export class AnswerUnavailableError extends Error {
  override name = 'AnswerUnavailableError';

  readonly statusCode = 503;
}

/** The embedding provider failed, so there is nothing to search with. The error handler turns it into a 503. */
export class SearchUnavailableError extends Error {
  override name = 'SearchUnavailableError';

  readonly statusCode = 503;
}
