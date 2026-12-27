// Test helpers of the page: the providers and a fake server whose answer the test writes piece by piece.
import { QueryClientProvider } from '@tanstack/react-query';
import type { ReactElement } from 'react';
import { vi } from 'vitest';

import { createQueryClient } from '@/ui/api/createQueryClient';

export const Providers = ({ children }: { children: ReactElement }) => {
  const queryClient = createQueryClient();

  return <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>;
};

type StreamEvent = {
  name: 'token' | 'done' | 'error';
  content: object;
};

/** An open stream: the test sends its events, and an abort breaks it as the real `fetch` does. */
export const createFakeStream = () => {
  const encoder = new TextEncoder();
  const pipe = new TransformStream<Uint8Array, Uint8Array>();
  const writer = pipe.writable.getWriter();

  const send = ({ name, content }: StreamEvent) => {
    const message = `event: ${name}\ndata: ${JSON.stringify(content)}\n\n`;
    const bytes = encoder.encode(message);

    // Not awaited: the write ends only when the page reads it, and an aborted page never does.
    writer.write(bytes).catch(() => undefined);
  };

  const respond = (signal: AbortSignal) => {
    signal.addEventListener('abort', () => {
      writer.abort(signal.reason).catch(() => undefined);
    });

    return new Response(pipe.readable);
  };

  return { send, respond };
};

type FakeAnswer = (signal: AbortSignal) => Response;

/** Gives the answers one after another and remembers the questions and their signals. */
export const stubServer = (answers: FakeAnswer[]) => {
  const questions: unknown[] = [];
  const signals: AbortSignal[] = [];

  const fakeFetch: typeof fetch = (_url, options) => {
    const answer = answers[questions.length];
    const signal = options?.signal;

    if (!answer || !signal || typeof options.body !== 'string') {
      throw new Error('The test has no answer for this request');
    }

    questions.push(JSON.parse(options.body));
    signals.push(signal);

    return Promise.resolve(answer(signal));
  };

  vi.stubGlobal('fetch', fakeFetch);

  return { questions, signals };
};
