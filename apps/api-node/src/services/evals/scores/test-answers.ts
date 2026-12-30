// Used by tests only: a question with its answer, verdict and measured row.
import type { Verdict } from '@/services/evals/answers/judge-answer';
import type { AnswerRecord } from '@/services/evals/answers/run-records';
import type { EvalQuestion } from '@/services/evals/question-set';

import { type AnswerRow, measureAnswer } from './measure-answers';

export const EXPECTED_PAGE = 'https://handbook.gitlab.com/handbook/support/on-call/';
export const CLAIM = { claim: 'It is blue.', reason: 'Not said.' };
const USAGE = { provider: 'gemini', model: 'a', promptVersion: 'v', inputTokens: 1, outputTokens: 1 };

// `satisfies` checks the type and keeps it narrow: TypeScript still knows that this question is a covered one.
export const COVERED_QUESTION = {
  id: 'weekend',
  question: 'Who is on call?',
  isCovered: true,
  difficulty: 'easy',
  expectedPages: [EXPECTED_PAGE],
  keyFacts: ['The engineer', 'At the weekend']
} satisfies EvalQuestion;

export const createAnswer = (overrides: Partial<AnswerRecord> = {}): AnswerRecord => {
  return {
    id: 'weekend',
    text: 'The engineer.',
    isCovered: true,
    isCutOff: false,
    usage: USAGE,
    costUsd: 0.001,
    firstTextMs: 500,
    totalMs: 1_000,
    parts: [{ url: EXPECTED_PAGE, headingPath: 'Page', content: 'Text', score: 0.8 }],
    ...overrides
  };
};

export const createVerdict = (marks: boolean[], overrides: Partial<Verdict> = {}): Verdict => {
  const facts = marks.map((isPresent, i) => ({ number: i + 1, reason: 'Because.', isPresent }));

  return { facts, contradictions: [], unsupportedClaims: [], ...overrides };
};

export const createRow = (overrides: Partial<AnswerRow> = {}): AnswerRow => {
  const row = measureAnswer({
    question: COVERED_QUESTION,
    answer: createAnswer(),
    verdict: createVerdict([true, true])
  });

  return { ...row, judgeCostUsd: 0.004, ...overrides };
};
