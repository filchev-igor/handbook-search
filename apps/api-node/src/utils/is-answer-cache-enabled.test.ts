import { describe, expect, it } from 'vitest';

import { isAnswerCacheEnabled } from './is-answer-cache-enabled';

const SETTINGS = {
  ANSWER_CACHE_TTL_SECONDS: 60,
  EXPOSE_USAGE: false,
  LLM_PROVIDER: 'gemini',
  EMBEDDING_PROVIDER: 'ollama'
} as const;

describe('isAnswerCacheEnabled', () => {
  it('is on for real providers', () => {
    expect(isAnswerCacheEnabled(SETTINGS)).toBe(true);
  });

  it.each([
    ['the time is 0', { ANSWER_CACHE_TTL_SECONDS: 0 }],
    ['the evals ask for the usage', { EXPOSE_USAGE: true }],
    ['the model is a fake', { LLM_PROVIDER: 'fake' as const }],
    ['the embedder is a fake', { EMBEDDING_PROVIDER: 'fake' as const }]
  ])('is off when %s', (_name, overrides) => {
    expect(isAnswerCacheEnabled({ ...SETTINGS, ...overrides })).toBe(false);
  });
});
