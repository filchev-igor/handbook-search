import { describe, expect, it } from 'vitest';

import type { AnswerRow } from '@/services/evals/scores/measure-answers';
import type { AnswerRunInfo } from '@/services/evals/types';

import { formatAnswerReport } from './format-answer-report';
import { formatComparisonReport } from './format-comparison-report';

const RUN: AnswerRunInfo = {
  date: '2026-12-28',
  backend: 'node',
  database: 'handbook',
  questionsVersion: 'questions-v2',
  answerModel: 'model-a',
  answerPromptVersion: 'answer-v2',
  judgeModel: 'model-b',
  judgePromptVersion: 'judge-v1',
  partLimit: 5,
  relevanceThreshold: 0.65,
  runLabel: '1'
};

const createRow = (overrides: Partial<AnswerRow> = {}): AnswerRow => {
  return {
    id: 'weekend',
    questionText: 'Who is on call?',
    group: 'covered',
    difficulty: 'easy',
    status: 'correct',
    refusedBy: null,
    factShare: 1,
    missingFacts: [],
    contradictions: [],
    unsupportedClaims: [],
    errorSource: null,
    isCutOff: false,
    answerText: 'The engineer.',
    costUsd: 0.001,
    judgeCostUsd: 0.004,
    firstTextMs: 500,
    totalMs: 1_500,
    ...overrides
  };
};

describe('formatAnswerReport', () => {
  it('shows an error with its cause, and a claim that is not in the parts', () => {
    const wrongRow = createRow({
      id: 'retro',
      status: 'incorrect',
      factShare: 0,
      errorSource: 'search',
      missingFacts: [{ fact: 'Thirty minutes', reason: 'Not said.' }],
      unsupportedClaims: [{ claim: 'It takes a day.', reason: 'Not in the parts.' }]
    });
    const report = formatAnswerReport({ run: RUN, rows: [createRow(), wrongRow] });

    expect(report).toContain('1 of 2 (50.0%)');
    expect(report).toContain('| 1 | retro | easy | incomplete or wrong | search | Thirty minutes (Not said.) | - |');
    expect(report).toContain('| 1 | retro | covered | It takes a day. | Not in the parts. |');
  });
});

describe('formatComparisonReport', () => {
  it('keeps the old prompt when the gain of all runs is below the rule, and shows each run', () => {
    const wrongRun = [createRow({ status: 'incorrect' })];
    const correctRun = [createRow()];
    const base = { info: RUN, runs: [wrongRun, wrongRun] };
    const other = { info: { ...RUN, answerPromptVersion: 'answer-v3' }, runs: [correctRun, wrongRun] };
    const report = formatComparisonReport({ base, other });

    expect(report).toContain('Here: 1, 0 and 0, so **answer-v2**.');
    expect(report).toContain('| 2 | Correct answers in each run | 0, 0 | 1, 0 |');
    expect(report).toContain('| 1 | Who is on call? | incorrect, incorrect | correct, incorrect |');
  });
});
