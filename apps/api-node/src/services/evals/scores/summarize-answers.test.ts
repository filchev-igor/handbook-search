import { describe, expect, it } from 'vitest';

import { summarizeAnswers, summarizeCost, summarizeRefusals } from './summarize-answers';
import { CLAIM, createRow } from './test-answers';

describe('summaries', () => {
  const rows = [
    createRow(),
    createRow({ status: 'incorrect', factShare: 0.5, errorSource: 'search', unsupportedClaims: [CLAIM] }),
    createRow({ status: 'refused', refusedBy: 'model', factShare: 0, errorSource: 'model', firstTextMs: null }),
    createRow({ group: 'close', difficulty: null, status: 'answered', factShare: null, unsupportedClaims: [CLAIM] }),
    createRow({ group: 'close', difficulty: null, status: 'refused', refusedBy: 'model', factShare: null }),
    createRow({
      group: 'far',
      difficulty: null,
      status: 'refused',
      refusedBy: 'threshold',
      factShare: null,
      costUsd: 0,
      firstTextMs: null
    })
  ];

  it('counts only the covered questions, and the grounded ones only among the answers', () => {
    expect(summarizeAnswers(rows)).toEqual({
      coveredCount: 3,
      correctCount: 1,
      meanFactShare: 0.5,
      wrongRefusalCount: 1,
      searchErrorCount: 1,
      modelErrorCount: 1,
      answeredCount: 2,
      groundedCount: 1
    });
  });

  it('shows the refusals of close and far questions apart, with who refused', () => {
    expect(summarizeRefusals(rows)).toEqual({
      close: { questionCount: 2, thresholdRefusalCount: 0, modelRefusalCount: 1, answeredCount: 1 },
      far: { questionCount: 1, thresholdRefusalCount: 1, modelRefusalCount: 0, answeredCount: 0 }
    });
  });

  it('leaves the free refusals of the threshold out of the average price', () => {
    const { meanAnswerCostUsd } = summarizeCost(rows);

    expect(meanAnswerCostUsd).toBeCloseTo(0.001);
  });
});
