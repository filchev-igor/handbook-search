import { describe, expect, it } from 'vitest';

import { compareAnswers } from './compare-answers';
import type { AnswerRow } from './measure-answers';

const CLAIM = { claim: 'It is blue.', reason: 'Not said.' };
const QUESTION_COUNT = 5;

type RunOptions = {
  correctCount: number;
  closeStatus?: AnswerRow['status'];
  inventedCount?: number;
};

const createRow = (overrides: Partial<AnswerRow>): AnswerRow => {
  return {
    id: 'question',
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
    totalMs: 1_000,
    ...overrides
  };
};

const createRun = ({ correctCount, closeStatus = 'refused', inventedCount = 0 }: RunOptions) => {
  const coveredRows = Array.from({ length: QUESTION_COUNT }, (_value, i) => {
    return createRow({
      id: `question-${String(i)}`,
      status: i < correctCount ? 'correct' : 'incorrect',
      unsupportedClaims: i < inventedCount ? [CLAIM] : []
    });
  });
  const refusedBy = closeStatus === 'refused' ? 'model' : null;

  return [...coveredRows, createRow({ id: 'close', group: 'close', status: closeStatus, refusedBy })];
};

describe('compareAnswers', () => {
  const baseRuns = [createRun({ correctCount: 1 }), createRun({ correctCount: 1 })];

  it.each<{ name: string; otherRuns: AnswerRow[][]; isOtherBetter: boolean }>([
    {
      name: 'four more correct answers in both runs together are enough',
      otherRuns: [createRun({ correctCount: 4 }), createRun({ correctCount: 2 })],
      isOtherBetter: true
    },
    {
      name: 'three more can be chance',
      otherRuns: [createRun({ correctCount: 4 }), createRun({ correctCount: 1 })],
      isOtherBetter: false
    },
    {
      name: 'one lost refusal of a close question outweighs them',
      otherRuns: [createRun({ correctCount: 5 }), createRun({ correctCount: 5, closeStatus: 'answered' })],
      isOtherBetter: false
    },
    {
      name: 'one more answer with an invented claim is allowed',
      otherRuns: [createRun({ correctCount: 5, inventedCount: 1 }), createRun({ correctCount: 5 })],
      isOtherBetter: true
    },
    {
      name: 'two more answers with an invented claim are not',
      otherRuns: [createRun({ correctCount: 5, inventedCount: 1 }), createRun({ correctCount: 5, inventedCount: 1 })],
      isOtherBetter: false
    }
  ])('$name', ({ otherRuns, isOtherBetter }) => {
    expect(compareAnswers({ baseRuns, otherRuns }).isOtherBetter).toBe(isOtherBetter);
  });

  it('lists the questions whose results differ, whatever the order of the runs', () => {
    const mixedRuns = [createRun({ correctCount: 1 }), createRun({ correctCount: 2 })];
    const swappedRuns = [createRun({ correctCount: 3 }), createRun({ correctCount: 1 })];

    expect(compareAnswers({ baseRuns: mixedRuns, otherRuns: swappedRuns }).differences).toMatchObject([
      { id: 'question-2', baseStatuses: 'incorrect, incorrect', otherStatuses: 'correct, incorrect' }
    ]);
  });
});
