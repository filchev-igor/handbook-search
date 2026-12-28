import { describe, expect, it } from 'vitest';

import { findMisses, type FoundPart, measureQuestion, summarizeSearch } from './measure-search';
import type { EvalQuestion } from './question-set';

const EXPECTED_PAGE = 'https://handbook.gitlab.com/handbook/support/on-call/';
const OTHER_EXPECTED_PAGE = 'https://handbook.gitlab.com/handbook/support/channels/';
const WRONG_PAGE = 'https://handbook.gitlab.com/handbook/support/';

const COVERED_QUESTION: EvalQuestion = {
  id: 'weekend',
  question: 'Who is on call at the weekend?',
  isCovered: true,
  expectedPages: [EXPECTED_PAGE, OTHER_EXPECTED_PAGE],
  keyFacts: ['The on-call engineer']
};

const CLOSE_QUESTION: EvalQuestion = { id: 'salary', question: 'The salary?', isCovered: false, topic: 'close' };

// 4 characters are one token.
const createParts = (urls: string[], tokensPerPart = 400): FoundPart[] => {
  return urls.map((url, i) => ({ url, content: 'text'.repeat(tokensPerPart), score: 0.8 - i / 100 }));
};

describe('measureQuestion', () => {
  it('finds the first part of any expected page', () => {
    const parts = createParts([WRONG_PAGE, OTHER_EXPECTED_PAGE, EXPECTED_PAGE]);

    expect(measureQuestion({ question: COVERED_QUESTION, parts })).toEqual({
      id: 'weekend',
      group: 'covered',
      rank: 2,
      isHitInBudget: true,
      topScore: 0.8,
      tokens: 1_200,
      questionText: 'Who is on call at the weekend?',
      expectedPages: [EXPECTED_PAGE, OTHER_EXPECTED_PAGE],
      foundPages: [WRONG_PAGE, OTHER_EXPECTED_PAGE, EXPECTED_PAGE]
    });
  });

  it('gives small parts more places in the budget of 2,000 tokens, and big parts fewer', () => {
    const urls = [WRONG_PAGE, WRONG_PAGE, WRONG_PAGE, EXPECTED_PAGE];
    const smallParts = createParts(urls, 200);
    const bigParts = createParts(urls, 800);

    expect(measureQuestion({ question: COVERED_QUESTION, parts: smallParts }).isHitInBudget).toBe(true);
    expect(measureQuestion({ question: COVERED_QUESTION, parts: bigParts })).toMatchObject({
      rank: 4,
      isHitInBudget: false
    });
  });

  it('is a miss when the page is not found', () => {
    const parts = createParts([WRONG_PAGE]);

    expect(measureQuestion({ question: COVERED_QUESTION, parts })).toMatchObject({ rank: null, isHitInBudget: false });
  });
});

describe('findMisses', () => {
  it('returns covered questions whose page is after place 5 or not found', () => {
    const fiveWrongPages = Array.from({ length: 5 }, () => WRONG_PAGE);
    const hit = measureQuestion({ question: COVERED_QUESTION, parts: createParts([EXPECTED_PAGE]) });
    const lateRow = measureQuestion({
      question: COVERED_QUESTION,
      parts: createParts([...fiveWrongPages, EXPECTED_PAGE])
    });
    const missingRow = measureQuestion({ question: COVERED_QUESTION, parts: createParts([WRONG_PAGE]) });
    const closeRow = measureQuestion({ question: CLOSE_QUESTION, parts: createParts([WRONG_PAGE]) });

    expect(findMisses([hit, lateRow, missingRow, closeRow])).toEqual([lateRow, missingRow]);
    // Five parts of one page are one page.
    expect(lateRow.foundPages).toEqual([WRONG_PAGE]);
  });
});

describe('summarizeSearch', () => {
  it.each([
    [1, { hitRateAt1: 1, hitRateAt3: 1, hitRateAt5: 1, hitRateAt10: 1 }],
    [3, { hitRateAt1: 0, hitRateAt3: 1, hitRateAt5: 1, hitRateAt10: 1 }],
    [4, { hitRateAt1: 0, hitRateAt3: 0, hitRateAt5: 1, hitRateAt10: 1 }],
    [5, { hitRateAt1: 0, hitRateAt3: 0, hitRateAt5: 1, hitRateAt10: 1 }],
    [6, { hitRateAt1: 0, hitRateAt3: 0, hitRateAt5: 0, hitRateAt10: 1 }],
    [11, { hitRateAt1: 0, hitRateAt3: 0, hitRateAt5: 0, hitRateAt10: 0 }]
  ])('counts place %i in the hit rates that reach it', (place, hitRates) => {
    const wrongPages = Array.from({ length: place - 1 }, () => WRONG_PAGE);
    const parts = createParts([...wrongPages, EXPECTED_PAGE]);
    const row = measureQuestion({ question: COVERED_QUESTION, parts });

    expect(summarizeSearch([row])).toMatchObject(hitRates);
  });

  it('counts only the covered questions', () => {
    const rows = [
      measureQuestion({ question: COVERED_QUESTION, parts: createParts([EXPECTED_PAGE]) }),
      measureQuestion({ question: COVERED_QUESTION, parts: createParts([WRONG_PAGE, EXPECTED_PAGE]) }),
      measureQuestion({ question: COVERED_QUESTION, parts: createParts([WRONG_PAGE]) }),
      measureQuestion({ question: CLOSE_QUESTION, parts: createParts([WRONG_PAGE]) })
    ];

    expect(summarizeSearch(rows)).toEqual({
      coveredCount: 3,
      hitRateAt1: 1 / 3,
      hitRateAt3: 2 / 3,
      hitRateAt5: 2 / 3,
      hitRateAt10: 2 / 3,
      budgetHitRate: 2 / 3,
      // (1 + 1/2 + 0) / 3
      meanReciprocalRank: 0.5,
      meanTokens: 533
    });
  });
});
