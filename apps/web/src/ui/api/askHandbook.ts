import { API_BASE_URL } from '@/config';
import type { ServerSentMessage } from '@/ui/utils/splitServerSentEvents';

import { AskError, BROKEN_OFF_MESSAGE, UNREACHABLE_MESSAGE } from './askError';
import { askDoneSchema, type AskEvent, askTokenSchema, errorBodySchema } from './contract';
import { readServerSentEvents } from './readServerSentEvents';

const ASK_URL = `${API_BASE_URL}/api/ask`;

export type AskOptions = {
  question: string;
  signal: AbortSignal;
};

const sendQuestion = async ({ question, signal }: AskOptions) => {
  try {
    return await fetch(ASK_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ question }),
      signal
    });
  } catch (error) {
    signal.throwIfAborted();

    throw new AskError(UNREACHABLE_MESSAGE, { cause: error });
  }
};

const readResponseError = async (response: Response) => {
  // Not JSON: something in front of the API answered, for example the proxy when the API is down.
  const rawBody: unknown = await response.json().catch(() => null);
  const parsedBody = errorBodySchema.safeParse(rawBody);
  const message = parsedBody.data?.message ?? UNREACHABLE_MESSAGE;

  return new AskError(message);
};

/** Null for an event the contract does not name. Throws when the content does not match the contract. */
const parseAskEvent = ({ name, content }: ServerSentMessage): AskEvent | null => {
  if (name === 'token') {
    const rawToken: unknown = JSON.parse(content);

    return { type: 'token', ...askTokenSchema.parse(rawToken) };
  }

  if (name === 'done') {
    const rawDone: unknown = JSON.parse(content);

    return { type: 'done', ...askDoneSchema.parse(rawDone) };
  }

  if (name === 'error') {
    const rawError: unknown = JSON.parse(content);
    const { message } = errorBodySchema.parse(rawError);

    throw new AskError(message);
  }

  return null;
};

/**
 * Asks a question and gives the answer event by event; `done` is always the last one.
 * Every failure is an AskError, except a cancelled question: that throws the reason of the signal.
 */
export const askHandbook = async function* ({ question, signal }: AskOptions): AsyncGenerator<AskEvent, void> {
  const response = await sendQuestion({ question, signal });

  if (!response.ok || !response.body) {
    const responseError = await readResponseError(response);

    signal.throwIfAborted();

    throw responseError;
  }

  try {
    for await (const message of readServerSentEvents(response.body)) {
      const event = parseAskEvent(message);

      if (event) {
        yield event;
      }

      if (event?.type === 'done') {
        return;
      }
    }
  } catch (error) {
    signal.throwIfAborted();

    if (error instanceof AskError) {
      throw error;
    }

    throw new AskError(BROKEN_OFF_MESSAGE, { cause: error });
  }

  // The connection closed quietly: without this check half an answer would look like a whole one.
  throw new AskError(BROKEN_OFF_MESSAGE);
};
