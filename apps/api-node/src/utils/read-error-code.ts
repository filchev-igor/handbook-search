/**
 * The code of an error or of its cause (42P01 of PostgreSQL, ECONNREFUSED), else its name.
 * For a log that must not have the message: a database error repeats the values of the query, here the text of an answer.
 */
export const readErrorCode = (error: unknown): string => {
  if (!(error instanceof Error)) {
    return 'unknown';
  }

  if ('code' in error && typeof error.code === 'string') {
    return error.code;
  }

  return error.cause === undefined ? error.name : readErrorCode(error.cause);
};
