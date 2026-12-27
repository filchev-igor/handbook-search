import { afterEach, describe, expect, it } from 'vitest';

import { createOllamaLlm } from './ollama-llm';
import { PROMPT, readAnswer, TEXT_RESULT } from './test-llm';
import { startTestServer, type TestServer } from './test-server';

const TEXT_EVENTS = [
  { message: { role: 'assistant', content: 'The ' }, done: false },
  { message: { role: 'assistant', content: 'manager.' }, done: false }
];

let server: TestServer | undefined;

const startOllama = async (events: object[]) => {
  const body = events.map((event) => `${JSON.stringify(event)}\n`).join('');

  server = await startTestServer([{ status: 200, body }]);

  return { server, client: createOllamaLlm({ baseUrl: server.url }) };
};

const createEnd = (reason: string) => {
  return { message: { content: '' }, done: true, done_reason: reason, prompt_eval_count: 11, eval_count: 7 };
};

afterEach(async () => {
  await server?.close();
  server = undefined;
});

describe('createOllamaLlm', () => {
  it('reads one JSON object per line', async () => {
    const { client } = await startOllama([...TEXT_EVENTS, createEnd('stop')]);

    await expect(readAnswer(client)).resolves.toEqual([
      ...TEXT_RESULT,
      { type: 'finish', isCutOff: false, usage: { inputTokens: 11, outputTokens: 7 } }
    ]);
  });

  it('turns thinking off and sets the size of the context', async () => {
    const { server: ollama, client } = await startOllama([createEnd('stop')]);

    await readAnswer(client);

    expect(ollama.requests[0]?.url).toBe('/api/chat');
    expect(ollama.requests[0]?.body).toEqual({
      model: 'qwen3.5:4b',
      messages: [
        { role: 'system', content: PROMPT.systemPrompt },
        { role: 'user', content: PROMPT.userPrompt }
      ],
      stream: true,
      think: false,
      options: { num_ctx: 8_192, num_predict: 2_048 }
    });
  });

  it('marks an answer that hit the token limit', async () => {
    const { client } = await startOllama([createEnd('length')]);

    await expect(readAnswer(client)).resolves.toMatchObject([{ type: 'finish', isCutOff: true }]);
  });

  it('fails on an error in the middle of the answer and keeps its reason', async () => {
    const { client } = await startOllama([...TEXT_EVENTS, { error: 'model runner has stopped' }]);

    await expect(readAnswer(client)).rejects.toMatchObject({ message: /model runner has stopped/ });
  });
});
