import { describe, expect, it } from 'vitest';

import type { EvalQuestion } from '@/services/evals/question-set';

import { measureAnswer, measureAnswers } from './measure-answers';
import { CLAIM, COVERED_QUESTION, createAnswer, createVerdict, EXPECTED_PAGE } from './test-answers';

const SECOND_PAGE = 'https://handbook.gitlab.com/handbook/support/channels/';
const WRONG_PAGE = 'https://handbook.gitlab.com/handbook/support/';

const CLOSE_QUESTION: EvalQuestion = { id: 'salary', question: 'The salary?', isCovered: false, topic: 'close' };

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
