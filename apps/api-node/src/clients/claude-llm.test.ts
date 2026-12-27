import { afterEach, describe, expect, it } from 'vitest';

import { createClaudeLlm } from './claude-llm';
import { API_KEY, formatServerSentEvents, PROMPT, readAnswer, TEXT_RESULT } from './test-llm';
import { startTestServer, type TestServer } from './test-server';

const TEXT_EVENTS = [
  { type: 'message_start', message: { usage: { input_tokens: 11, output_tokens: 1 } } },
  { type: 'content_block_start', index: 0, content_block: { type: 'thinking' } },
  { type: 'content_block_delta', index: 0, delta: { type: 'signature_delta', signature: 'abc' } },
  { type: 'ping' },
  { type: 'content_block_delta', index: 1, delta: { type: 'text_delta', text: 'The ' } },
  { type: 'content_block_delta', index: 1, delta: { type: 'text_delta', text: 'manager.' } }
];

let server: TestServer | undefined;

const startClaude = async (events: object[]) => {
  server = await startTestServer([{ status: 200, body: formatServerSentEvents(events) }]);

  return { server, client: createClaudeLlm({ apiKey: API_KEY, baseUrl: server.url }) };
};

const createEnd = (stopReason: string) => {
  return { type: 'message_delta', delta: { stop_reason: stopReason }, usage: { output_tokens: 7 } };
};

afterEach(async () => {
  await server?.close();
  server = undefined;
});

describe('createClaudeLlm', () => {
  it('gives the text without thinking, then the end with the tokens of the first and the last event', async () => {
    const { client } = await startClaude([...TEXT_EVENTS, createEnd('end_turn'), { type: 'message_stop' }]);

    await expect(readAnswer(client)).resolves.toEqual([
      ...TEXT_RESULT,
      { type: 'finish', isCutOff: false, usage: { inputTokens: 11, outputTokens: 7 } }
    ]);
  });

  it('sends the version of the API and the key in the headers', async () => {
    const { server: claude, client } = await startClaude([createEnd('end_turn')]);

    await readAnswer(client);

    const [request] = claude.requests;

    expect(request?.url).toBe('/v1/messages');
    expect(request?.headers).toMatchObject({ 'x-api-key': API_KEY, 'anthropic-version': '2026-10-21' });
    expect(request?.body).toEqual({
      model: 'claude-haiku-5-5',
      max_tokens: 2_048,
      system: PROMPT.systemPrompt,
      messages: [{ role: 'user', content: PROMPT.userPrompt }],
      stream: true,
      output_config: { effort: 'low' }
    });
  });

  it('marks an answer that hit the token limit', async () => {
    const { client } = await startClaude([createEnd('max_tokens')]);

    await expect(readAnswer(client)).resolves.toMatchObject([{ type: 'finish', isCutOff: true }]);
  });

  it('fails on an error in the middle of the answer and keeps its reason', async () => {
    const errorEvent = { type: 'error', error: { type: 'overloaded_error', message: 'Overloaded' } };
    const { client } = await startClaude([...TEXT_EVENTS, errorEvent]);

    await expect(readAnswer(client)).rejects.toMatchObject({ name: 'UpstreamError', message: /Overloaded/ });
  });

  it('fails when the model refuses to answer', async () => {
    const { client } = await startClaude([...TEXT_EVENTS, createEnd('refusal')]);

    await expect(readAnswer(client)).rejects.toMatchObject({ name: 'UpstreamError', message: /refusal/ });
  });
});
