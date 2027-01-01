import { describe, expect, it } from 'vitest';

import { buildAnswerCacheKey } from './build-answer-cache-key';

// The example of `x-answer-cache` in contract/openapi.yaml; AnswerCacheKeyTest.php of Laravel has the same one.
const SETTINGS = {
  promptVersion: 'answer-v2',
  llmName: { provider: 'gemini', model: 'gemini-3.5-flash-lite' },
  embeddingModel: 'gemini-embedding-2/768/heading-content-v1',
  relevanceThreshold: 0.65,
  partLimit: 5
};
const QUESTION = 'Who is ON call\t at  the Žalgiris weekend?';
const CONTRACT_KEY = '70c60a7dd71ab77f1a738ca9751281c7cae801d738694f6bf9bb7ebf547653c4';

const buildKey = (overrides: object = {}) => {
  return buildAnswerCacheKey({ ...SETTINGS, question: QUESTION, ...overrides });
};

describe('buildAnswerCacheKey', () => {
  it('gives the key of the example in the contract', () => {
    expect(buildKey()).toBe(CONTRACT_KEY);
  });

  it('is the same for other spaces and another case of latin letters', () => {
    expect(buildKey({ question: 'who is on call at the Žalgiris\nweekend?' })).toBe(buildKey());
  });

  it('keeps the case of other alphabets, because PHP and JavaScript could change it differently', () => {
    expect(buildKey({ question: QUESTION.replace('Ž', 'ž') })).not.toBe(buildKey());
  });

  it.each([
    ['question', { question: 'Who is on call today?' }],
    ['prompt', { promptVersion: 'answer-v3' }],
    ['model', { llmName: { provider: 'gemini', model: 'other' } }],
    ['provider', { llmName: { provider: 'ollama', model: 'gemini-3.5-flash-lite' } }],
    ['embedding model', { embeddingModel: 'gemini-embedding-2/768/content-v1' }],
    ['threshold', { relevanceThreshold: 0.66 }],
    ['number of parts', { partLimit: 6 }]
  ])('is another one for another %s', (_name, overrides) => {
    expect(buildKey(overrides)).not.toBe(buildKey());
  });
});
