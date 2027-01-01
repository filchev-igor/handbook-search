import { Readable } from 'node:stream';

import type { FastifyBaseLogger, FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import { z } from 'zod';

import type { AskDoneEvent, AskEvent, LoggedAsk } from '@/types/ask';
import type { LlmName } from '@/types/llm';
import { InvalidRequestError } from '@/types/request-errors';
import { createErrorBody } from '@/utils/create-error-body';
import { createTextSchema } from '@/utils/create-text-schema';

const QUESTION_MAX_LENGTH = 500;

// The same rules as components.schemas.AskRequest in contract/openapi.yaml.
const askRequestSchema = z.strictObject({
  question: createTextSchema(QUESTION_MAX_LENGTH)
});

type AskRouteOptions = {
  app: FastifyInstance;
  ask: LoggedAsk;
  isUsageExposed: boolean;
  llmName: LlmName;
};

type EventMessage = {
  name: 'token' | 'done' | 'error';
  content: object;
};

type MessagesOptions = {
  events: AsyncIterable<AskEvent> | AskEvent[];
  isUsageExposed: boolean;
  llmName: LlmName;
  signal: AbortSignal;
  log: FastifyBaseLogger;
};

type DoneOptions = {
  event: AskDoneEvent;
  isUsageExposed: boolean;
};

/**
 * Aborts when the client closes the connection before the end of the answer.
 * Not Fastify's `request.signal`: it follows the request, which closes as soon as its body is read, so it would cancel
 * every answer at once.
 */
const createDisconnectSignal = ({ raw: response }: FastifyReply) => {
  const controller = new AbortController();

  const handleResponseClose = () => {
    if (!response.writableFinished) {
      controller.abort();
    }
  };

  response.once('close', handleResponseClose);

  return controller.signal;
};

// JSON.stringify writes a line break as \n, so the data is always one line, as SSE needs.
const formatMessage = ({ name, content }: EventMessage) => {
  return `event: ${name}\ndata: ${JSON.stringify(content)}\n\n`;
};

/** The fields are named one by one, so the price and the times of the log never reach the client. */
const createDoneContent = ({ event, isUsageExposed }: DoneOptions) => {
  const { isCovered, isCutOff, sources, usage } = event;

  if (!isUsageExposed) {
    return { isCovered, isCutOff, sources };
  }

  if (!usage?.answer) {
    return { isCovered, isCutOff, sources, usage: null };
  }

  const { provider, model, promptVersion, inputTokens, outputTokens } = usage.answer;

  return { isCovered, isCutOff, sources, usage: { provider, model, promptVersion, inputTokens, outputTokens } };
};

/** Writes the events in the format of the contract; whatever happens, a client that is still there gets a last event. */
const streamMessages = async function* ({ events, isUsageExposed, llmName, signal, log }: MessagesOptions) {
  // The search is already done; the model is called when the first event is read.
  const startedAt = performance.now();
  let isFinished = false;

  try {
    for await (const event of events) {
      if (event.type === 'token') {
        yield formatMessage({ name: 'token', content: { text: event.text } });
      } else {
        const { isCovered, isCutOff, sources, usage } = event;
        const doneContent = createDoneContent({ event, isUsageExposed });
        const isCached = usage === null;

        isFinished = true;
        // Without the question and the answer: people may write personal things.
        log.info({ ...usage, isCached, isCovered, isCutOff, sourceCount: sources.length }, 'answer done');
        yield formatMessage({ name: 'done', content: doneContent });
      }
    }
  } catch (error) {
    if (!signal.aborted) {
      isFinished = true;
      log.error({ err: error }, 'answer failed');
      yield formatMessage({ name: 'error', content: createErrorBody(error) });
    }
  } finally {
    // Also runs when Fastify closes the stream because the client left.
    if (!isFinished) {
      const elapsedMs = performance.now() - startedAt;

      // The provider never told the tokens, so there is no price: only which model worked for nobody, and how long.
      log.info({ ...llmName, elapsedMs: Math.round(elapsedMs) }, 'client left before the end of the answer');
    }
  }
};

export const registerAskRoute = ({ app, ask, isUsageExposed, llmName }: AskRouteOptions) => {
  const handleQuestionAsk = async (request: FastifyRequest, reply: FastifyReply) => {
    const parsedBody = askRequestSchema.safeParse(request.body);

    if (!parsedBody.success) {
      throw new InvalidRequestError('The question does not match the contract');
    }

    const signal = createDisconnectSignal(reply);
    const events = await ask({ question: parsedBody.data.question, signal, log: request.log });
    const messages = streamMessages({ events, isUsageExposed, llmName, signal, log: request.log });

    return reply
      .header('Content-Type', 'text/event-stream; charset=utf-8')
      .header('Cache-Control', 'no-cache')
      .send(Readable.from(messages));
  };

  app.post('/api/ask', handleQuestionAsk);
};
