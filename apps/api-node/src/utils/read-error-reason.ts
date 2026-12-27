/** The database driver puts the whole query with the page text into its message; the cause holds the short reason. */
export const readErrorReason = (error: unknown) => {
  if (!(error instanceof Error)) {
    return 'Unknown error';
  }

  return error.cause instanceof Error ? error.cause.message : error.message;
};
