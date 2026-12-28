import { describe, expect, it } from 'vitest';

import { QUESTIONS_FILE } from './eval-paths';
import { parseQuestionSet, readQuestionSet } from './question-set';

const createCoveredQuestion = (changes: Record<string, unknown> = {}) => {
  return {
    id: 'weekend',
    question: 'Who is on call at the weekend?',
    isCovered: true,
    difficulty: 'easy',
    expectedPages: ['https://handbook.gitlab.com/handbook/support/on-call/'],
    keyFacts: ['The on-call engineer'],
    ...changes
  };
};

const createSetText = (questions: object[]) => {
  return JSON.stringify({ version: 'test-v1', section: 'handbook/support', questions });
};

describe('parseQuestionSet', () => {
  it('reads covered and uncovered questions', () => {
    const uncoveredQuestion = { id: 'bread', question: 'How do I bake bread?', isCovered: false, topic: 'far' };
    const setText = createSetText([createCoveredQuestion(), uncoveredQuestion]);

    expect(parseQuestionSet(setText).questions).toEqual([createCoveredQuestion(), uncoveredQuestion]);
  });

  it.each([
    ['a covered question without a page', { expectedPages: [] }],
    ['a covered question without a fact', { keyFacts: [] }],
    ['all pages required when there is only one', { isEveryPageRequired: true }],
    ['a page that is not a full address', { expectedPages: ['handbook/support/on-call.md'] }],
    ['a question above the limit of the API', { question: 'a'.repeat(501) }],
    ['an unknown field, for example a typing mistake', { keyFact: 'The on-call engineer' }]
  ])('refuses %s', (_case, changes) => {
    const setText = createSetText([createCoveredQuestion(changes)]);

    expect(() => parseQuestionSet(setText)).toThrow();
  });

  it('refuses two questions with the same id', () => {
    const setText = createSetText([createCoveredQuestion(), createCoveredQuestion({ question: 'Another one?' })]);

    expect(() => parseQuestionSet(setText)).toThrow('two questions have the same id');
  });
});

describe('evals/questions.json', () => {
  it('is valid and holds 30 to 60 covered and 5 to 10 uncovered questions', async () => {
    const { questions } = await readQuestionSet(QUESTIONS_FILE);
    const coveredCount = questions.filter(({ isCovered }) => isCovered).length;
    const uncoveredCount = questions.length - coveredCount;

    expect(coveredCount).toBeGreaterThanOrEqual(30);
    expect(coveredCount).toBeLessThanOrEqual(60);
    expect(uncoveredCount).toBeGreaterThanOrEqual(5);
    expect(uncoveredCount).toBeLessThanOrEqual(10);
  });

  it('expects only pages of the loaded section', async () => {
    const { questions, section } = await readQuestionSet(QUESTIONS_FILE);
    const pages = questions.flatMap((question) => (question.isCovered ? question.expectedPages : []));
    const sectionUrl = `https://handbook.gitlab.com/${section}/`;
    const foreignPages = pages.filter((page) => !page.startsWith(sectionUrl));

    expect(foreignPages).toEqual([]);
  });
});
