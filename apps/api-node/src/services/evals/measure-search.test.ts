import { describe, expect, it } from 'vitest';

import { type FoundPart, measureQuestion, summarizeSearch } from './measure-search';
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
      isHit: true,
      isHitInBudget: true,
      topScore: 0.8,
      tokens: 1_200
    });
  });

  it.each([
    [5, true],
    [6, false]
  ])('counts place %i as a hit: %s', (place, isHit) => {
    const wrongPages = Array.from({ length: place - 1 }, () => WRONG_PAGE);
    const parts = createParts([...wrongPages, EXPECTED_PAGE], 100);

    expect(measureQuestion({ question: COVERED_QUESTION, parts })).toMatchObject({ rank: place, isHit });
  });

  it('gives small parts more places in the budget of 2,000 tokens, and big parts fewer', () => {
    const urls = [WRONG_PAGE, WRONG_PAGE, WRONG_PAGE, EXPECTED_PAGE];
    const smallParts = createParts(urls, 200);
    const bigParts = createParts(urls, 800);

    expect(measureQuestion({ question: COVERED_QUESTION, parts: smallParts }).isHitInBudget).toBe(true);
    expect(measureQuestion({ question: COVERED_QUESTION, parts: bigParts })).toMatchObject({
      isHit: true,
      isHitInBudget: false
    });
  });

  it('is a miss when the page is not found', () => {
    const parts = createParts([WRONG_PAGE]);

    expect(measureQuestion({ question: COVERED_QUESTION, parts })).toMatchObject({ rank: null, isHit: false });
  });
});

describe('summarizeSearch', () => {
  it('counts only the covered questions', () => {
    const rows = [
      measureQuestion({ question: COVERED_QUESTION, parts: createParts([EXPECTED_PAGE]) }),
      measureQuestion({ question: COVERED_QUESTION, parts: createParts([WRONG_PAGE, EXPECTED_PAGE]) }),
      measureQuestion({ question: COVERED_QUESTION, parts: createParts([WRONG_PAGE]) }),
      measureQuestion({ question: CLOSE_QUESTION, parts: createParts([WRONG_PAGE]) })
    ];

    expect(summarizeSearch(rows)).toEqual({
      coveredCount: 3,
      hitCount: 2,
      hitRate: 2 / 3,
      firstPlaceRate: 1 / 3,
      budgetHitRate: 2 / 3,
      // (1 + 1/2 + 0) / 3
      meanReciprocalRank: 0.5,
      meanTokens: 533
    });
  });
});
