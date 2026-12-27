import { describe, expect, it } from 'vitest';

import { ConfigError, parseConfig } from '@/config';

import { createLlmClient } from './create-llm-client';

type EnvironmentOverrides = Record<string, string>;

const createConfig = (overrides: EnvironmentOverrides) => {
  return parseConfig({ DATABASE_URL: 'postgresql://handbook@127.0.0.1:5432/handbook', ...overrides });
};

describe('createLlmClient', () => {
  it('uses Gemini by default', () => {
    const client = createLlmClient(createConfig({ GEMINI_API_KEY: 'key' }));

    expect(client).toMatchObject({ provider: 'gemini', model: 'gemini-3.5-flash-lite' });
  });

  it('uses Claude when it is chosen', () => {
    const client = createLlmClient(createConfig({ LLM_PROVIDER: 'claude', ANTHROPIC_API_KEY: 'key' }));

    expect(client).toMatchObject({ provider: 'claude', model: 'claude-haiku-5-5' });
  });

  it('needs no key for Ollama', () => {
    const client = createLlmClient(createConfig({ LLM_PROVIDER: 'ollama' }));

    expect(client).toMatchObject({ provider: 'ollama', model: 'qwen3.5:4b' });
  });

  it.each([
    ['gemini', 'GEMINI_API_KEY'],
    ['claude', 'ANTHROPIC_API_KEY']
  ])('names the missing key of %s, also when it is empty as in .env.example', (provider, keyName) => {
    const config = createConfig({ LLM_PROVIDER: provider, [keyName]: '' });

    expect(() => createLlmClient(config)).toThrow(ConfigError);
    expect(() => createLlmClient(config)).toThrow(keyName);
  });
});
