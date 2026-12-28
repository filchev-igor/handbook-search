import { describe, expect, it } from 'vitest';

import { compareAnswers } from './compare-answers';
import type { Verdict } from './judge-answer';
import { type AnswerRow, measureAnswer, measureAnswers } from './measure-answers';
import type { EvalQuestion } from './question-set';
import type { AnswerRecord } from './run-records';
import { summarizeAnswers, summarizeCost, summarizeRefusals } from './summarize-answers';

const EXPECTED_PAGE = 'https://handbook.gitlab.com/handbook/support/on-call/';
const SECOND_PAGE = 'https://handbook.gitlab.com/handbook/support/channels/';
const WRONG_PAGE = 'https://handbook.gitlab.com/handbook/support/';
const USAGE = { provider: 'gemini', model: 'a', promptVersion: 'v', inputTokens: 1, outputTokens: 1 };
const CLAIM = { claim: 'It is blue.', reason: 'Not said.' };

const COVERED_QUESTION: EvalQuestion = {
  id: 'weekend',
  question: 'Who is on call?',
  isCovered: true,
  difficulty: 'easy',
  expectedPages: [EXPECTED_PAGE],
  keyFacts: ['The engineer', 'At the weekend']
};

const CLOSE_QUESTION: EvalQuestion = { id: 'salary', question: 'The salary?', isCovered: false, topic: 'close' };

const createAnswer = (overrides: Partial<AnswerRecord> = {}): AnswerRecord => {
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

const createVerdict = (marks: boolean[], overrides: Partial<Verdict> = {}): Verdict => {
  const facts = marks.map((isPresent, i) => ({ number: i + 1, reason: 'Because.', isPresent }));

  return { facts, contradictions: [], unsupportedClaims: [], ...overrides };
};

const createRow = (overrides: Partial<AnswerRow> = {}): AnswerRow => {
  const row = measureAnswer({
    question: COVERED_QUESTION,
    answer: createAnswer(),
    verdict: createVerdict([true, true])
  });

  return { ...row, judgeCostUsd: 0.004, ...overrides };
};

describe('measureAnswer', () => {
  it('is correct with every fact and no contradiction, also when it has a claim that is not in the parts', () => {
    const verdict = createVerdict([true, true], { unsupportedClaims: [CLAIM] });

    expect(measureAnswer({ question: COVERED_QUESTION, answer: createAnswer(), verdict })).toMatchObject({
      status: 'correct',
      factShare: 1,
      errorSource: null,
      unsupportedClaims: [CLAIM]
    });
  });

  it('is incorrect without one of the facts, and names it', () => {
    const verdict = createVerdict([true, false]);

    expect(measureAnswer({ question: COVERED_QUESTION, answer: createAnswer(), verdict })).toMatchObject({
      status: 'incorrect',
      factShare: 0.5,
      missingFacts: [{ fact: 'At the weekend', reason: 'Because.' }]
    });
  });

  it('is incorrect with a contradiction, though every fact is there', () => {
    const verdict = createVerdict([true, true], { contradictions: [CLAIM] });

    expect(measureAnswer({ question: COVERED_QUESTION, answer: createAnswer(), verdict }).status).toBe('incorrect');
  });

  it.each([
    { name: 'the model, when the page was among the parts', url: EXPECTED_PAGE, errorSource: 'model' },
    { name: 'the search, when it was not', url: WRONG_PAGE, errorSource: 'search' }
  ])('blames $name', ({ url, errorSource }) => {
    const answer = createAnswer({ parts: [{ url, headingPath: 'Page', content: 'Text', score: 0.8 }] });
    const row = measureAnswer({ question: COVERED_QUESTION, answer, verdict: createVerdict([false, false]) });

    expect(row.errorSource).toBe(errorSource);
  });

  it('blames the search when only one of two required pages was among the parts', () => {
    const question: EvalQuestion = {
      ...COVERED_QUESTION,
      expectedPages: [EXPECTED_PAGE, SECOND_PAGE],
      isEveryPageRequired: true
    };
    const row = measureAnswer({ question, answer: createAnswer(), verdict: createVerdict([true, false]) });

    expect(row.errorSource).toBe('search');
  });

  it('counts a refusal of a covered question as an error without any fact', () => {
    const answer = createAnswer({ isCovered: false, text: '', firstTextMs: null });

    expect(measureAnswer({ question: COVERED_QUESTION, answer, verdict: null })).toMatchObject({
      status: 'refused',
      refusedBy: 'model',
      factShare: 0,
      errorSource: 'model'
    });
  });

  it('knows that the threshold refused when the model was not called', () => {
    const answer = createAnswer({ isCovered: false, text: '', usage: null, parts: [] });

    expect(measureAnswer({ question: CLOSE_QUESTION, answer, verdict: null })).toMatchObject({
      status: 'refused',
      refusedBy: 'threshold',
      factShare: null,
      errorSource: null
    });
  });
});

describe('measureAnswers', () => {
  it('refuses to measure a run with an answer that was not judged', () => {
    const run = { questions: [COVERED_QUESTION], answers: [createAnswer()], verdicts: [] };

    expect(() => measureAnswers(run)).toThrow(/weekend has no saved verdict/);
  });

  it('needs no verdict for a refusal', () => {
    const answer = createAnswer({ id: 'salary', isCovered: false, text: '' });
    const rows = measureAnswers({ questions: [CLOSE_QUESTION], answers: [answer], verdicts: [] });

    expect(rows).toMatchObject([{ id: 'salary', status: 'refused', judgeCostUsd: 0 }]);
  });
});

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

describe('compareAnswers', () => {
  const createRows = (correctCount: number, closeStatus: AnswerRow['status']) => {
    const coveredRows = Array.from({ length: 5 }, (_value, i) => {
      return createRow({ id: `question-${String(i)}`, status: i < correctCount ? 'correct' : 'incorrect' });
    });
    const refusedBy = closeStatus === 'refused' ? 'model' : null;

    return [...coveredRows, createRow({ id: 'close', group: 'close', status: closeStatus, refusedBy })];
  };

  it.each([
    { name: 'three more correct answers are enough', correctCount: 4, closeStatus: 'refused', isOtherBetter: true },
    { name: 'two more can be chance', correctCount: 3, closeStatus: 'refused', isOtherBetter: false },
    { name: 'a lost refusal outweighs them', correctCount: 5, closeStatus: 'answered', isOtherBetter: false }
  ] as const)('$name', ({ correctCount, closeStatus, isOtherBetter }) => {
    const baseRows = createRows(1, 'refused');
    const otherRows = createRows(correctCount, closeStatus);

    expect(compareAnswers({ baseRows, otherRows }).isOtherBetter).toBe(isOtherBetter);
  });

  it('lists only the questions with another result', () => {
    const { differences } = compareAnswers({ baseRows: createRows(1, 'refused'), otherRows: createRows(2, 'refused') });

    expect(differences.map(({ baseRow }) => baseRow.id)).toEqual(['question-1']);
  });
});
