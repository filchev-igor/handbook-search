import { describe, expect, it } from 'vitest';

import { ConfigError, parseConfig } from '@/config';
import type { EmbedTextsOptions } from '@/types/embedder';

import { buildEmbedder, createEmbedder } from './create-embedder';

const DATABASE_URL = 'postgresql://handbook@127.0.0.1:5432/handbook';
const DOCUMENT = { headingPath: 'Support > On-call', content: 'Page the engineer.' };

const createFakeProvider = () => {
  const receivedTexts: string[] = [];

  const embedTexts = ({ texts }: EmbedTextsOptions) => {
    receivedTexts.push(...texts);

    return Promise.resolve({ vectors: [], inputTokens: null });
  };

  const runSettings = { batchSize: 1, pace: null, usdPerMillionTokens: 0 };

  return { provider: { model: 'fake-model', embedTexts, runSettings }, receivedTexts };
};

describe('buildEmbedder', () => {
  it('marks a document and a query with different prefixes', async () => {
    const { provider, receivedTexts } = createFakeProvider();
    const embedder = buildEmbedder({ provider, textFormat: 'heading-content' });

    await embedder.embedDocuments({ documents: [DOCUMENT] });
    await embedder.embedQuery({ query: 'Who is on call?' });

    expect(receivedTexts).toEqual([
      'title: Support > On-call | text: Page the engineer.',
      'task: search result | query: Who is on call?'
    ]);
  });

  it('leaves the headings out in the content format', async () => {
    const { provider, receivedTexts } = createFakeProvider();
    const embedder = buildEmbedder({ provider, textFormat: 'content' });

    await embedder.embedDocuments({ documents: [DOCUMENT] });

    expect(receivedTexts).toEqual(['title: none | text: Page the engineer.']);
  });

  it('names the model, the size and the text format, so different vectors are never mixed', () => {
    const { provider } = createFakeProvider();
    const withHeadings = buildEmbedder({ provider, textFormat: 'heading-content' });
    const contentOnly = buildEmbedder({ provider, textFormat: 'content' });

    expect(withHeadings.embeddingModel).toBe('fake-model/768/heading-content-v1');
    expect(contentOnly.embeddingModel).toBe('fake-model/768/content-v1');
  });
});

describe('createEmbedder', () => {
  it('uses Gemini by default', () => {
    const config = parseConfig({ DATABASE_URL, GEMINI_API_KEY: 'key' });

    expect(createEmbedder(config).embeddingModel).toBe('gemini-embedding-2/768/heading-content-v1');
  });

  it('names the missing key, also when it is empty as in .env.example', () => {
    const config = parseConfig({ DATABASE_URL, GEMINI_API_KEY: '' });

    expect(() => createEmbedder(config)).toThrow(ConfigError);
    expect(() => createEmbedder(config)).toThrow(/GEMINI_API_KEY/);
  });

  it('needs no key for Ollama', () => {
    const config = parseConfig({ DATABASE_URL, EMBEDDING_PROVIDER: 'ollama' });

    expect(createEmbedder(config).embeddingModel).toBe('embeddinggemma:300m/768/heading-content-v1');
  });
});
