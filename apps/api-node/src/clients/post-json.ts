import { createRequestGuard } from './request-guard';
import { sendPost } from './send-post';
import { type AttemptOutcome, sendWithRetries } from './send-with-retries';
import { UpstreamError } from './upstream-error';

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

const sendRequest = ({ url, headers, body, timeoutMs, signal }: RequestOptions) => {
  const runGuarded = createRequestGuard({ timeoutMs, signal });

  const readAnswer = async (requestSignal: AbortSignal): Promise<AttemptOutcome<string>> => {
    const response = await sendPost({ url, headers, body, signal: requestSignal });
    const responseText = await response.text();

    if (!response.ok) {
      return { isSuccessful: false, status: response.status, errorText: responseText };
    }

    return { isSuccessful: true, content: responseText };
  };

  return runGuarded(readAnswer);
};

/** Reads a text as JSON; the text of another service may be anything. */
export const parseJson = (responseText: string): unknown => {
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
export const postJson = async ({ retryDelayMs, ...request }: PostOptions) => {
  const sendAttempt = () => sendRequest(request);
  const responseText = await sendWithRetries({ sendAttempt, retryDelayMs, signal: request.signal });

  return parseJson(responseText);
};
