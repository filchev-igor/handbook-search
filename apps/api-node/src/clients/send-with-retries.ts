import { setTimeout as sleep } from 'node:timers/promises';

import { UpstreamError } from './upstream-error';

const MAX_RETRIES = 3;
const DEFAULT_RETRY_DELAY_MS = 1_000;
const BACKOFF_FACTOR = 2;
const HTTP_TOO_MANY_REQUESTS = 429;
const HTTP_SERVER_ERROR_MIN = 500;
const ERROR_TEXT_MAX_LENGTH = 300;

type RefusedAnswer = {
  isSuccessful: false;
  status: number;
  /** The body of the answer: the reason, for the log. */
  errorText: string;
};

type AcceptedAnswer<Content> = {
  isSuccessful: true;
  content: Content;
};

export type AttemptOutcome<Content> = AcceptedAnswer<Content> | RefusedAnswer;

type RetryOptions<Content> = {
  sendAttempt: () => Promise<AttemptOutcome<Content>>;
  /** The pause before the second attempt; each next pause is twice as long. */
  retryDelayMs?: number | undefined;
  signal?: AbortSignal | undefined;
};

/**
 * Repeats a call only on 429 and 5xx, so use it only for calls that are safe to repeat.
 * A network error or a time limit is not repeated: the caller hears about it at once.
 */
export const sendWithRetries = async <Content>({
  sendAttempt,
  retryDelayMs = DEFAULT_RETRY_DELAY_MS,
  signal
}: RetryOptions<Content>) => {
  let outcome = await sendAttempt();

  for (let retry = 1; retry <= MAX_RETRIES; retry += 1) {
    // 429 (too many requests) and 5xx (the service is failing) may pass if we wait; a success or another 4xx will not change.
    // Read again in every round, because `outcome` is a new one each time.
    const isTemporaryFailure =
      !outcome.isSuccessful && (outcome.status === HTTP_TOO_MANY_REQUESTS || outcome.status >= HTTP_SERVER_ERROR_MIN);

    if (!isTemporaryFailure) {
      break;
    }

    // Each pause is twice as long as the one before: 1,000 × 2⁰ = 1 s, 1,000 × 2¹ = 2 s, 1,000 × 2² = 4 s.
    const delayMs = retryDelayMs * BACKOFF_FACTOR ** (retry - 1);

    await sleep(delayMs, undefined, { signal });
    outcome = await sendAttempt();
  }

  if (!outcome.isSuccessful) {
    const { status, errorText } = outcome;
    const message = `The service answered ${String(status)}: ${errorText.slice(0, ERROR_TEXT_MAX_LENGTH)}`;

    throw new UpstreamError({ message, status });
  }

  return outcome.content;
};
