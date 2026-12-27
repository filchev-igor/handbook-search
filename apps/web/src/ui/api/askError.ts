export const UNREACHABLE_MESSAGE = "Couldn't reach the server. Try again.";
export const BROKEN_OFF_MESSAGE = 'The answer was interrupted. Try again.';

/** A failed question; its message is written for the person who asked. */
export class AskError extends Error {
  override name = 'AskError';
}
