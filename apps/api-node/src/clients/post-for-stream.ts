import { createRequestGuard } from './request-guard';
import { sendPost } from './send-post';
import { type AttemptOutcome, sendWithRetries } from './send-with-retries';
import { UpstreamError } from './upstream-error';

type StreamRequest = {
  url: string;
  headers?: Record<string, string>;
  body: unknown;
  /** The longest silence: before the first byte and between two parts of the answer. */
  silenceTimeoutMs: number;
  signal?: AbortSignal | undefined;
};

type PostStreamOptions = StreamRequest & {
  /** The pause before the second attempt; each next pause is twice as long. */
  retryDelayMs?: number | undefined;
};

type StreamReader = ReadableStreamDefaultReader<Uint8Array>;

type OpenedStream = {
  reader: StreamReader;
  /** The guard of this attempt: it also limits every read. */
  runGuarded: ReturnType<typeof createRequestGuard>;
};

const openStream = ({ url, headers, body, silenceTimeoutMs, signal }: StreamRequest) => {
  const runGuarded = createRequestGuard({ timeoutMs: silenceTimeoutMs, signal });

  const readHeaders = async (requestSignal: AbortSignal): Promise<AttemptOutcome<OpenedStream>> => {
    const response = await sendPost({ url, headers, body, signal: requestSignal });

    if (!response.ok) {
      const errorText = await response.text();

      return { isSuccessful: false, status: response.status, errorText };
    }

    if (!response.body) {
      throw new UpstreamError({ message: 'The service answered without a body', status: response.status });
    }

    return { isSuccessful: true, content: { reader: response.body.getReader(), runGuarded } };
  };

  return runGuarded(readHeaders);
};

const closeReader = async (reader: StreamReader) => {
  try {
    await reader.cancel();
  } catch {
    // The stream had already failed or been aborted: the connection is closed, there is nothing left to release.
  }
};

/**
 * Sends a POST request and gives the parts of the answer as they arrive.
 * Repeats (429 and 5xx) only before the first part: later the reader already has a piece of the answer.
 * When the caller stops reading, the connection is closed, so the service stops working for nobody.
 */
export const postForStream = async function* ({ retryDelayMs, ...request }: PostStreamOptions) {
  const sendAttempt = () => openStream(request);
  const { reader, runGuarded } = await sendWithRetries({ sendAttempt, retryDelayMs, signal: request.signal });

  try {
    let part = await runGuarded(() => reader.read());

    while (!part.done) {
      yield part.value;
      part = await runGuarded(() => reader.read());
    }
  } finally {
    await closeReader(reader);
  }
};
