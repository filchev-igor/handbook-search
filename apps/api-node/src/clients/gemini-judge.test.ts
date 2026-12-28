import { afterEach, describe, expect, it } from 'vitest';

import { createGeminiJudge } from './gemini-judge';
import { API_KEY, PROMPT } from './test-llm';
import { startTestServer, type TestServer } from './test-server';

const JSON_SCHEMA = { type: 'object' };
const USAGE = { total_input_tokens: 700, total_output_tokens: 90, total_thought_tokens: 210 };

let server: TestServer | undefined;

const startJudge = async (interaction: object) => {
  server = await startTestServer([{ status: 200, body: JSON.stringify(interaction) }]);

  return { server, judge: createGeminiJudge({ apiKey: API_KEY, baseUrl: server.url }) };
};

const createInteraction = (status: string) => {
  const steps = [
    { type: 'thought', signature: 'abc' },
    {
      type: 'model_output',
      content: [
        { type: 'text', text: '{"a":' },
        { type: 'text', text: '1}' }
      ]
    }
  ];

  return { status, steps, usage: USAGE };
};

afterEach(async () => {
  await server?.close();
  server = undefined;
});

describe('createGeminiJudge', () => {
  it('gives the text of the output without thinking, and counts thinking as output', async () => {
    const { judge } = await startJudge(createInteraction('completed'));

    await expect(judge.generateJson({ ...PROMPT, jsonSchema: JSON_SCHEMA })).resolves.toEqual({
      text: '{"a":1}',
      usage: { inputTokens: 700, outputTokens: 300 }
    });
  });

  it('asks for JSON of the given schema and does not let Google store the request', async () => {
    const { server: gemini, judge } = await startJudge(createInteraction('completed'));

    await judge.generateJson({ ...PROMPT, jsonSchema: JSON_SCHEMA });

    expect(gemini.requests[0]?.headers['x-goog-api-key']).toBe(API_KEY);
    expect(gemini.requests[0]?.body).toEqual({
      model: 'gemini-3.8-flash',
      system_instruction: PROMPT.systemPrompt,
      input: PROMPT.userPrompt,
      store: false,
      response_format: { type: 'text', mime_type: 'application/json', schema: JSON_SCHEMA },
      generation_config: { max_output_tokens: 8_192, thinking_level: 'low' }
    });
  });

  it('fails when the verdict was cut off', async () => {
    const { judge } = await startJudge(createInteraction('incomplete'));
    const verdict = judge.generateJson({ ...PROMPT, jsonSchema: JSON_SCHEMA });

    await expect(verdict).rejects.toMatchObject({ name: 'UpstreamError', message: /incomplete/ });
  });

  it.each([
    ['2026-12-31T23:59:59Z', 0.75],
    ['2027-01-01T00:00:00Z', 1.5]
  ])('takes the price of the day: at %s the input costs %f', (time, inputPrice) => {
    const now = Date.parse(time);
    const judge = createGeminiJudge({ apiKey: API_KEY, now });

    expect(judge.price.usdPerMillionInputTokens).toBe(inputPrice);
  });
});
