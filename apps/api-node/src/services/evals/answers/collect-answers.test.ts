import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import type { EvalQuestion } from '@/services/evals/question-set';
import type { JsonModel } from '@/types/llm';

import type { AnswerClient } from './answer-client';
import { type AnswerSetup, collectAnswers, collectVerdicts } from './collect-answers';

const PAGE = 'https://handbook.gitlab.com/handbook/support/on-call/';
const OTHER_PAGE = 'https://handbook.gitlab.com/handbook/support/';
const USAGE = { provider: 'gemini', model: 'model-a', promptVersion: 'v1', inputTokens: 1_000, outputTokens: 100 };
const PRICE = { usdPerMillionInputTokens: 1, usdPerMillionOutputTokens: 10 };
const VERDICT = { facts: [{ number: 1, reason: 'Said.', isPresent: true }], contradictions: [], unsupportedClaims: [] };

const SETUP: AnswerSetup = {
  model: 'model-a',
  promptVersion: 'v1',
  price: PRICE,
  partLimit: 5,
  relevanceThreshold: 0.65
};

type ApiAnswer = Awaited<ReturnType<AnswerClient['askQuestion']>>;

let directory: string;
let filePath: string;

const createQuestion = (id: string): EvalQuestion => {
  return {
    id,
    question: `Question ${id}?`,
    isCovered: true,
    difficulty: 'easy',
    expectedPages: [PAGE],
    keyFacts: ['A fact']
  };
};

const createClient = (overrides: Partial<ApiAnswer> = {}) => {
  const askedQuestions: string[] = [];

  const client: AnswerClient = {
    askQuestion: (question) => {
      askedQuestions.push(question);

      return Promise.resolve({
        text: 'An answer.',
        isCovered: true,
        isCutOff: false,
        sources: [{ url: PAGE }],
        usage: USAGE,
        firstTextMs: 5,
        totalMs: 10,
        ...overrides
      });
    },
    findParts: () => {
      return Promise.resolve([
        { url: PAGE, headingPath: 'Page', content: 'Shown.', score: 0.65 },
        { url: OTHER_PAGE, headingPath: 'Page', content: 'Below the threshold.', score: 0.64 }
      ]);
    }
  };

  return { client, askedQuestions };
};

const createJudge = () => {
  const prompts: string[] = [];

  const judge: JsonModel = {
    model: 'fake-judge',
    price: PRICE,
    generateJson: ({ userPrompt }) => {
      prompts.push(userPrompt);

      return Promise.resolve({ text: JSON.stringify(VERDICT), usage: { inputTokens: 1, outputTokens: 1 } });
    }
  };

  return { judge, prompts };
};

const collect = (client: AnswerClient, ids: string[]) => {
  const questions = ids.map((id) => createQuestion(id));

  return collectAnswers({ client, questions, setup: SETUP, filePath, onSaved: () => undefined });
};

beforeEach(() => {
  directory = mkdtempSync(path.join(tmpdir(), 'evals-'));
  filePath = path.join(directory, 'runs', 'run.jsonl');
});

afterEach(() => {
  rmSync(directory, { recursive: true });
});

describe('collectAnswers', () => {
  it('saves the answer with its price and only the parts the model saw', async () => {
    const { client } = createClient();

    await expect(collect(client, ['a'])).resolves.toMatchObject([
      // 1,000 × 1 + 100 × 10 = 2,000 of a million.
      { id: 'a', text: 'An answer.', costUsd: 0.002, parts: [{ content: 'Shown.' }] }
    ]);
  });

  it('does not ask again what a stopped run has saved', async () => {
    const { client, askedQuestions } = createClient();

    await collect(client, ['a']);

    const answers = await collect(client, ['a', 'b']);

    expect(askedQuestions).toEqual(['Question a?', 'Question b?']);
    expect(answers.map(({ id }) => id)).toEqual(['a', 'b']);
  });

  it.each([
    ['another model answered', { usage: { ...USAGE, model: 'model-b' } }, /answered by model-b/],
    ['the answer used another page', { sources: [{ url: OTHER_PAGE }] }, /other parts/],
    ['the threshold refused, though a part is above it', { isCovered: false, sources: [], usage: null }, /other parts/]
  ])('stops and saves nothing when %s', async (...[, overrides, message]) => {
    const { client } = createClient(overrides);

    await expect(collect(client, ['a'])).rejects.toThrow(message);

    const { client: workingClient, askedQuestions } = createClient();

    await collect(workingClient, ['a']);

    expect(askedQuestions).toHaveLength(1);
  });
});

describe('collectVerdicts', () => {
  it('judges every answer once and skips the refusals', async () => {
    const questions = [createQuestion('a'), createQuestion('b')];
    const { client } = createClient();
    const [answer] = await collect(client, ['a']);
    const { judge, prompts } = createJudge();
    const verdictsPath = path.join(directory, 'verdicts.jsonl');

    if (!answer) {
      throw new Error('No answer was saved');
    }

    const answers = [answer, { ...answer, id: 'b', isCovered: false, text: '' }];
    const options = { judge, questions, answers, filePath: verdictsPath, onSaved: () => undefined };

    await collectVerdicts(options);

    const verdicts = await collectVerdicts(options);

    expect(prompts).toHaveLength(1);
    expect(prompts[0]).toContain('Shown.');
    expect(verdicts).toMatchObject([{ id: 'a', verdict: VERDICT }]);
  });
});
