// POST /api/ask over a real connection: `app.inject` has none, so it cannot show what happens when a client leaves.
import { afterEach, describe, expect, it, vi } from 'vitest';

import { buildApp } from '@/app';
import type { Ask, AskEvent, AskRequest } from '@/types/ask';

const LLM_NAME = { provider: 'fake', model: 'fake-model' };

type App = ReturnType<typeof buildApp>;

type AnswerRequest = (signal: AbortSignal) => ReturnType<Ask>;

let openApp: App | undefined;

const waitForAbort = (signal: AbortSignal) => {
  return new Promise<never>((_resolve, reject) => {
    signal.addEventListener('abort', () => {
      reject(new Error('aborted'));
    });
  });
};

/** A model that writes one piece and then thinks forever. */
const streamOnePiece = async function* (signal: AbortSignal): AsyncGenerator<AskEvent, void> {
  yield { type: 'token', text: 'Call ' };
  await waitForAbort(signal);
};

/** Starts a server on a random port, asks one question and lets the test leave with `controller.abort()`. */
const askServer = async (answerRequest: AnswerRequest) => {
  const requests: AskRequest[] = [];

  const ask: Ask = (request) => {
    requests.push(request);

    return answerRequest(request.signal);
  };

  const search = () => Promise.reject(new Error('not used here'));

  openApp = buildApp({
    allowedHostnames: ['127.0.0.1'],
    logLevel: 'silent',
    llmName: LLM_NAME,
    ping: () => Promise.resolve(),
    search,
    ask
  });

  const logInfo = vi.fn();

  // Every request has a log of its own, made by Fastify.
  openApp.addHook('onRequest', (request) => {
    vi.spyOn(request.log, 'info').mockImplementation(logInfo);

    return Promise.resolve();
  });

  const address = await openApp.listen({ host: '127.0.0.1', port: 0 });
  const url = `${address}/api/ask`;
  const controller = new AbortController();
  const answer = fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ question: 'Who?' }),
    signal: controller.signal
  });

  return { answer, controller, requests, logInfo };
};

afterEach(async () => {
  await openApp?.close();
  openApp = undefined;
});

describe('POST /api/ask when the client leaves', () => {
  it('stops the work during the search', async () => {
    const { answer, controller, requests } = await askServer(waitForAbort);
    const rejection = expect(answer).rejects.toMatchObject({ name: 'AbortError' });

    await vi.waitFor(() => {
      expect(requests).toHaveLength(1);
    });
    expect(requests[0]?.signal.aborted).toBe(false);
    controller.abort();
    await rejection;

    await vi.waitFor(() => {
      expect(requests[0]?.signal.aborted).toBe(true);
    });
  });

  it('sends each piece at once and stops the work in the middle of the answer', async () => {
    const { answer, controller, requests } = await askServer((signal) => Promise.resolve(streamOnePiece(signal)));
    const response = await answer;
    const firstPart = await response.body?.getReader().read();
    const firstBytes = firstPart?.value ?? new Uint8Array();

    // The model is still "thinking": the piece did not wait for the end of the answer.
    expect(Buffer.from(firstBytes).toString()).toBe('event: token\ndata: {"text":"Call "}\n\n');
    expect(requests[0]?.signal.aborted).toBe(false);

    controller.abort();

    await vi.waitFor(() => {
      expect(requests[0]?.signal.aborted).toBe(true);
    });
  });

  it('logs which model worked for nobody, and how long', async () => {
    const { answer, controller, logInfo } = await askServer((signal) => Promise.resolve(streamOnePiece(signal)));
    const response = await answer;

    await response.body?.getReader().read();
    controller.abort();

    await vi.waitFor(() => {
      expect(logInfo).toHaveBeenCalledWith(
        { ...LLM_NAME, elapsedMs: expect.any(Number) as number },
        'client left before the end of the answer'
      );
    });
  });
});
