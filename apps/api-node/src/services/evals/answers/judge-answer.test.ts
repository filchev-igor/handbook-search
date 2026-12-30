import { describe, expect, it } from 'vitest';

import type { JsonModel, JsonPrompt } from '@/types/llm';

import { judgeAnswer, type JudgeRequest } from './judge-answer';

const REQUEST: JudgeRequest = {
  question: 'How long is the code valid?',
  answer: 'For 60 minutes.',
  keyFacts: ['It is valid for 60 minutes', 'It comes by email'],
  parts: [{ headingPath: 'Page', content: 'The code is valid for 60 minutes.' }]
};

const createVerdict = (factNumbers: number[]) => {
  const facts = factNumbers.map((number) => ({ number, reason: 'Said.', isPresent: true }));

  return { facts, contradictions: [], unsupportedClaims: [{ claim: 'It is blue.', reason: 'Not in the sources.' }] };
};

const createJudge = (texts: string[]) => {
  const prompts: JsonPrompt[] = [];

  const judge: JsonModel = {
    model: 'fake-judge',
    price: { usdPerMillionInputTokens: 1, usdPerMillionOutputTokens: 10 },
    generateJson: (prompt) => {
      const text = texts[prompts.length] ?? '';

      prompts.push(prompt);

      return Promise.resolve({ text, usage: { inputTokens: 1_000, outputTokens: 100 } });
    }
  };

  return { judge, prompts };
};

describe('judgeAnswer', () => {
  it('returns the verdict with its tokens and price', async () => {
    const verdict = createVerdict([1, 2]);
    const { judge, prompts } = createJudge([JSON.stringify(verdict)]);

    await expect(judgeAnswer({ judge, ...REQUEST })).resolves.toEqual({
      verdict,
      usage: { inputTokens: 1_000, outputTokens: 100 },
      // 1,000 × 1 + 100 × 10 = 2,000 of a million.
      costUsd: 0.002
    });
    expect(prompts[0]?.userPrompt).toContain('The code is valid for 60 minutes.');
  });

  it.each([
    ['text that is not JSON', 'Looks good!'],
    ['JSON of another shape', '{"score":5}'],
    ['a verdict without one of the facts', JSON.stringify(createVerdict([1]))],
    ['a verdict that marks one fact twice', JSON.stringify(createVerdict([1, 1]))],
    ['a verdict with a fact that does not exist', JSON.stringify(createVerdict([1, 2, 3]))]
  ])('asks once more after %s and counts both calls', async (_name, brokenText) => {
    const { judge, prompts } = createJudge([brokenText, JSON.stringify(createVerdict([2, 1]))]);

    await expect(judgeAnswer({ judge, ...REQUEST })).resolves.toMatchObject({
      usage: { inputTokens: 2_000, outputTokens: 200 },
      costUsd: 0.004
    });
    expect(prompts).toHaveLength(2);
  });

  it('gives up after the second broken verdict', async () => {
    const { judge, prompts } = createJudge(['no', 'no', 'no']);

    await expect(judgeAnswer({ judge, ...REQUEST })).rejects.toMatchObject({ name: 'UpstreamError' });
    expect(prompts).toHaveLength(2);
  });

  it('accepts an empty list of facts for a question the handbook does not answer', async () => {
    const { judge } = createJudge([JSON.stringify(createVerdict([]))]);

    await expect(judgeAnswer({ judge, ...REQUEST, keyFacts: [] })).resolves.toMatchObject({ verdict: { facts: [] } });
  });
});
