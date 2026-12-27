import { afterEach, describe, expect, it } from 'vitest';

import { createGeminiLlm } from './gemini-llm';
import { API_KEY, formatServerSentEvents, PROMPT, readAnswer, TEXT_RESULT } from './test-llm';
import { startTestServer, type TestServer } from './test-server';

const TEXT_EVENTS = [
  { event_type: 'interaction.created', interaction: { status: 'in_progress' } },
  { event_type: 'step.start', index: 0, step: { type: 'thought' } },
  { event_type: 'step.delta', index: 0, delta: { type: 'thought_signature', signature: 'abc' } },
  { event_type: 'step.delta', index: 1, delta: { type: 'text', text: 'The ' } },
  { event_type: 'step.delta', index: 1, delta: { type: 'text', text: 'manager.' } }
];

let server: TestServer | undefined;

const startGemini = async (events: object[]) => {
  server = await startTestServer([{ status: 200, body: formatServerSentEvents(events) }]);

  return { server, client: createGeminiLlm({ apiKey: API_KEY, baseUrl: server.url }) };
};

const createEnd = (status: string) => {
  const usage = { total_input_tokens: 11, total_output_tokens: 90, total_thought_tokens: 245 };

  return { event_type: 'interaction.completed', interaction: { status, usage } };
};

afterEach(async () => {
  await server?.close();
  server = undefined;
});

describe('createGeminiLlm', () => {
  it('gives the text without thinking, then the end, with thinking counted as output', async () => {
    const { client } = await startGemini([...TEXT_EVENTS, createEnd('completed')]);

    await expect(readAnswer(client)).resolves.toEqual([
      ...TEXT_RESULT,
      { type: 'finish', isCutOff: false, usage: { inputTokens: 11, outputTokens: 335 } }
    ]);
  });

  it('asks Google not to store the request, with the key only in the header', async () => {
    const { server: gemini, client } = await startGemini([createEnd('completed')]);

    await readAnswer(client);

    const [request] = gemini.requests;

    expect(request?.url).toBe('/v1beta/interactions');
    expect(request?.headers['x-goog-api-key']).toBe(API_KEY);
    expect(request?.body).toEqual({
      model: 'gemini-3.5-flash-lite',
      system_instruction: PROMPT.systemPrompt,
      input: PROMPT.userPrompt,
      stream: true,
      store: false,
      generation_config: { max_output_tokens: 2_048, thinking_level: 'minimal' }
    });
  });

  it('marks an answer that hit the token limit', async () => {
    const { client } = await startGemini([createEnd('incomplete')]);

    await expect(readAnswer(client)).resolves.toMatchObject([{ type: 'finish', isCutOff: true }]);
  });

  it('fails on an error in the middle of the answer and keeps its reason', async () => {
    const errorEvent = { event_type: 'error', error: { message: 'Deadline expired', code: 'gateway_timeout' } };
    const { client } = await startGemini([...TEXT_EVENTS, errorEvent]);

    await expect(readAnswer(client)).rejects.toMatchObject({ name: 'UpstreamError', message: /Deadline expired/ });
  });

  it('fails when the interaction ends with another status', async () => {
    const { client } = await startGemini([...TEXT_EVENTS, createEnd('failed')]);

    await expect(readAnswer(client)).rejects.toMatchObject({ name: 'UpstreamError', message: /failed/ });
  });

  it('fails when the stream ends without the end of the answer', async () => {
    const { client } = await startGemini(TEXT_EVENTS);

    await expect(readAnswer(client)).rejects.toMatchObject({ name: 'UpstreamError', message: /ended before/ });
  });
});
