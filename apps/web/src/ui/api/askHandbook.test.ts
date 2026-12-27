import { afterEach, describe, expect, it, vi } from 'vitest';

import { BROKEN_OFF_MESSAGE, UNREACHABLE_MESSAGE } from './askError';
import { askHandbook } from './askHandbook';
import type { AskEvent } from './contract';

const SOURCE = { title: 'On-Call Guide', url: 'https://handbook.gitlab.com/handbook/support/on-call/' };
const DONE = { isCovered: true, isCutOff: false, sources: [SOURCE] };
const SERVER_ERROR = { status: 503, code: 'ANSWER_UNAVAILABLE', message: 'The answer is not available right now.' };

type FakeStream = {
  pieces: Uint8Array[];
  isLeftOpen?: boolean;
  onCancel?: () => void;
};

const formatEvent = (name: string, content: object) => {
  return `event: ${name}\ndata: ${JSON.stringify(content)}\n\n`;
};

const encode = (text: string) => {
  return new TextEncoder().encode(text);
};

const createResponse = ({ pieces, isLeftOpen = false, onCancel = () => undefined }: FakeStream) => {
  const body = new ReadableStream<Uint8Array>({
    start: (controller) => {
      pieces.forEach((piece) => {
        controller.enqueue(piece);
      });

      if (!isLeftOpen) {
        controller.close();
      }
    },
    cancel: onCancel
  });

  return new Response(body, { status: 200 });
};

const stubFetch = (response: Response) => {
  const fakeFetch = vi.fn<typeof fetch>().mockResolvedValue(response);

  vi.stubGlobal('fetch', fakeFetch);

  return fakeFetch;
};

const ask = (signal = new AbortController().signal) => {
  return askHandbook({ question: 'Who is on call?', signal });
};

const readAll = async (events: AsyncIterable<AskEvent>) => {
  const received: AskEvent[] = [];

  for await (const event of events) {
    received.push(event);
  }

  return received;
};

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('askHandbook', () => {
  it('sends the question and gives the tokens, then the sources', async () => {
    const text = formatEvent('token', { text: 'The manager.' }) + formatEvent('done', DONE);
    const fakeFetch = stubFetch(createResponse({ pieces: [encode(text)] }));

    expect(await readAll(ask())).toEqual([
      { type: 'token', text: 'The manager.' },
      { type: 'done', ...DONE }
    ]);
    expect(fakeFetch.mock.calls[0]?.[0]).toBe('/api/ask');
    expect(fakeFetch.mock.calls[0]?.[1]).toMatchObject({ method: 'POST', body: '{"question":"Who is on call?"}' });
  });

  it('joins events and characters that the network cut at any byte', async () => {
    const text = formatEvent('token', { text: 'Žinynas – да' }) + formatEvent('done', DONE);
    const bytes = encode(text);
    const pieces = Array.from(bytes, (byte) => Uint8Array.of(byte));

    stubFetch(createResponse({ pieces }));

    expect((await readAll(ask()))[0]).toEqual({ type: 'token', text: 'Žinynas – да' });
  });

  it('ignores events with other names', async () => {
    const text = `: ping\n\n${formatEvent('usage', { tokens: 5 })}${formatEvent('done', DONE)}`;

    stubFetch(createResponse({ pieces: [encode(text)] }));

    expect(await readAll(ask())).toEqual([{ type: 'done', ...DONE }]);
  });

  it('gives the text that came before an error event, then throws its message', async () => {
    const text = formatEvent('token', { text: 'At the' }) + formatEvent('error', SERVER_ERROR);
    const events = ask();

    stubFetch(createResponse({ pieces: [encode(text)] }));

    expect((await events.next()).value).toEqual({ type: 'token', text: 'At the' });
    await expect(events.next()).rejects.toThrow(SERVER_ERROR.message);
  });

  it('reports a stream that closed without its last event', async () => {
    stubFetch(createResponse({ pieces: [encode(formatEvent('token', { text: 'At the' }))] }));

    await expect(readAll(ask())).rejects.toThrow(BROKEN_OFF_MESSAGE);
  });

  it('refuses a source whose link is not http', async () => {
    const done = { ...DONE, sources: [{ title: 'Bad', url: 'javascript:alert(1)' }] };

    stubFetch(createResponse({ pieces: [encode(formatEvent('done', done))] }));

    await expect(readAll(ask())).rejects.toThrow(BROKEN_OFF_MESSAGE);
  });

  it('throws the message of a JSON error sent before the stream', async () => {
    stubFetch(Response.json(SERVER_ERROR, { status: 503 }));

    await expect(readAll(ask())).rejects.toThrow(SERVER_ERROR.message);
  });

  it('says that the server is unreachable when a proxy answers instead of the API', async () => {
    stubFetch(new Response('', { status: 500 }));

    await expect(readAll(ask())).rejects.toThrow(UNREACHABLE_MESSAGE);
  });

  it('says that the server is unreachable when the connection fails', async () => {
    vi.stubGlobal('fetch', vi.fn<typeof fetch>().mockRejectedValue(new TypeError('fetch failed')));

    await expect(readAll(ask())).rejects.toThrow(UNREACHABLE_MESSAGE);
  });

  it('throws the reason of the signal, not an AskError, when it is cancelled in the middle', async () => {
    const controller = new AbortController();
    const failBody = new TransformStream<Uint8Array, Uint8Array>();
    const writer = failBody.writable.getWriter();
    const events = ask(controller.signal);

    // As the real fetch does: an abort breaks the body that is being read.
    controller.signal.addEventListener('abort', () => {
      void writer.abort(controller.signal.reason);
    });
    stubFetch(new Response(failBody.readable));
    void writer.write(encode(formatEvent('token', { text: 'At the' })));

    expect((await events.next()).value).toEqual({ type: 'token', text: 'At the' });

    const nextEvent = events.next();

    controller.abort();

    await expect(nextEvent).rejects.toBe(controller.signal.reason);
  });

  it('closes the connection when the reader stops early', async () => {
    const handleBodyCancel = vi.fn();
    const pieces = [encode(formatEvent('token', { text: 'At the' }))];
    const events = ask();

    stubFetch(createResponse({ pieces, isLeftOpen: true, onCancel: handleBodyCancel }));
    await events.next();
    await events.return();

    expect(handleBodyCancel).toHaveBeenCalledOnce();
  });
});
