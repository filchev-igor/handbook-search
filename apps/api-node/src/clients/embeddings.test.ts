import { afterEach, describe, expect, it } from 'vitest';

import { createGeminiEmbeddings } from './gemini-embeddings';
import { createOllamaEmbeddings } from './ollama-embeddings';
import { startTestServer, type TestServer } from './test-server';

const VECTOR_SIZE = 768;
const API_KEY = 'secret-key';

type AnswerOptions = {
  vectors: number[][];
  status?: number;
};

let server: TestServer | undefined;

const createVector = (value: number, size = VECTOR_SIZE) => {
  return Array.from({ length: size }, () => value);
};

const startGemini = async ({ vectors, status = 200 }: AnswerOptions) => {
  const embeddings = vectors.map((values) => ({ values }));
  const body = JSON.stringify({ embeddings, usageMetadata: { promptTokenCount: 7 } });

  server = await startTestServer([{ status, body }]);

  return { server, embedTexts: createGeminiEmbeddings({ apiKey: API_KEY, baseUrl: server.url }) };
};

const startOllama = async ({ vectors, status = 200 }: AnswerOptions) => {
  const body = JSON.stringify({ embeddings: vectors, prompt_eval_count: 5 });

  server = await startTestServer([{ status, body }]);

  return { server, embedTexts: createOllamaEmbeddings({ baseUrl: server.url }) };
};

afterEach(async () => {
  await server?.close();
  server = undefined;
});

describe('createGeminiEmbeddings', () => {
  it('returns the vectors in the order of the texts, with the token count', async () => {
    const vectors = [createVector(0.1), createVector(0.2)];
    const { embedTexts } = await startGemini({ vectors });

    await expect(embedTexts({ texts: ['a', 'b'] })).resolves.toEqual({ vectors, inputTokens: 7 });
  });

  it('asks for 768 numbers without a silent cut, with the key only in the header', async () => {
    const { server: gemini, embedTexts } = await startGemini({ vectors: [createVector(0.1)] });

    await embedTexts({ texts: ['a'] });

    const [request] = gemini.requests;

    expect(request?.url).toBe('/v1beta/models/gemini-embedding-2:batchEmbedContents');
    expect(request?.headers['x-goog-api-key']).toBe(API_KEY);
    expect(request?.body).toEqual({
      requests: [
        {
          model: 'models/gemini-embedding-2',
          content: { parts: [{ text: 'a' }] },
          embedContentConfig: { outputDimensionality: VECTOR_SIZE, autoTruncate: false }
        }
      ]
    });
  });

  it('refuses vectors of another size', async () => {
    const { embedTexts } = await startGemini({ vectors: [createVector(0.1, 3_072)] });

    await expect(embedTexts({ texts: ['a'] })).rejects.toMatchObject({ name: 'UpstreamError' });
  });

  it('refuses an answer with fewer vectors than texts', async () => {
    const { embedTexts } = await startGemini({ vectors: [createVector(0.1)] });

    await expect(embedTexts({ texts: ['a', 'b'] })).rejects.toThrow('Expected 2 vectors, received 1');
  });

  it('never puts the key into the error', async () => {
    const { embedTexts } = await startGemini({ vectors: [], status: 403 });

    await expect(embedTexts({ texts: ['a'] })).rejects.toSatisfy((error) => !String(error).includes(API_KEY));
  });
});

describe('createOllamaEmbeddings', () => {
  it('returns the vectors and asks for an error instead of a silent cut', async () => {
    const vectors = [createVector(0.3)];
    const { server: ollama, embedTexts } = await startOllama({ vectors });

    await expect(embedTexts({ texts: ['a'] })).resolves.toEqual({ vectors, inputTokens: 5 });
    expect(ollama.requests[0]?.url).toBe('/api/embed');
    expect(ollama.requests[0]?.body).toEqual({ model: 'embeddinggemma:300m', input: ['a'], truncate: false });
  });

  it('refuses vectors of another size', async () => {
    const { embedTexts } = await startOllama({ vectors: [createVector(0.3, 1_024)] });

    await expect(embedTexts({ texts: ['a'] })).rejects.toMatchObject({ name: 'UpstreamError' });
  });
});
