import { setTimeout as sleep } from 'node:timers/promises';

import { UpstreamError } from './upstream-error';

const MAX_ATTEMPTS = 4;
const DEFAULT_RETRY_DELAY_MS = 1_000;
const BACKOFF_FACTOR = 2;
const HTTP_TOO_MANY_REQUESTS = 429;
const HTTP_SERVER_ERROR_MIN = 500;
const ERROR_TEXT_MAX_LENGTH = 300;

type RequestOptions = {
  url: string;
  headers?: Record<string, string>;
  body: unknown;
  /** Time limit of one attempt, with the reading of the answer. */
  timeoutMs: number;
  signal?: AbortSignal | undefined;
};

type PostOptions = RequestOptions & {
  /** The pause before the second attempt; each next pause is twice as long. */
  retryDelayMs?: number | undefined;
};

const sendRequest = async ({ url, headers, body, timeoutMs, signal }: RequestOptions) => {
  const timeoutSignal = AbortSignal.timeout(timeoutMs);
  const requestSignal = signal ? AbortSignal.any([signal, timeoutSignal]) : timeoutSignal;

  try {
    const response = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...headers },
      body: JSON.stringify(body),
      // A redirect would carry our headers, and the API key in them, to another address.
      redirect: 'error',
      signal: requestSignal
    });
    const responseText = await response.text();

    return { status: response.status, isSuccessful: response.ok, responseText };
  } catch (error) {
    // The caller cancelled: that is not a failure of the other service.
    signal?.throwIfAborted();

    const message = timeoutSignal.aborted ? 'The service did not answer in time' : 'The service cannot be reached';

    throw new UpstreamError({ message, status: null, cause: error });
  }
};

const parseJson = (responseText: string): unknown => {
  try {
    return JSON.parse(responseText);
  } catch (error) {
    throw new UpstreamError({ message: 'The service answered with invalid JSON', status: null, cause: error });
  }
};

/**
 * Sends a POST request and returns the parsed JSON.
 * Repeats only on 429 and 5xx, so use it only for calls that are safe to repeat.
 */
export const postJson = async ({ retryDelayMs = DEFAULT_RETRY_DELAY_MS, ...request }: PostOptions) => {
  for (let attempt = 1; ; attempt += 1) {
    const { status, isSuccessful, responseText } = await sendRequest(request);

    if (isSuccessful) {
      return parseJson(responseText);
    }

    const isTemporary = status === HTTP_TOO_MANY_REQUESTS || status >= HTTP_SERVER_ERROR_MIN;

    if (!isTemporary || attempt === MAX_ATTEMPTS) {
      const errorText = responseText.slice(0, ERROR_TEXT_MAX_LENGTH);

      throw new UpstreamError({ message: `The service answered ${String(status)}: ${errorText}`, status });
    }

    const delayMs = retryDelayMs * BACKOFF_FACTOR ** (attempt - 1);

    await sleep(delayMs, undefined, { signal: request.signal });
  }
};
