import { readFile } from 'node:fs/promises';

import { z } from 'zod';

// The limit of components.schemas.AskRequest in contract/openapi.yaml: a longer question would be refused.
const QUESTION_MAX_LENGTH = 500;

const questionFields = {
  /** Names the question in the reports; it stays the same when the wording changes. */
  id: z.string().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/),
  question: z.string().trim().min(1).max(QUESTION_MAX_LENGTH)
};

const coveredQuestionSchema = z.strictObject({
  ...questionFields,
  isCovered: z.literal(true),
  /** Every page that answers the question alone: finding one of them is a hit. */
  expectedPages: z.array(z.url({ protocol: /^https$/ })).min(1),
  /** What a right answer must say, one fact in each line. The judge checks them one by one. */
  keyFacts: z.array(z.string().trim().min(1)).min(1)
});

const uncoveredQuestionSchema = z.strictObject({
  ...questionFields,
  isCovered: z.literal(false),
  /** `close`: about support or GitLab, so the search finds similar parts; `far`: about something else. */
  topic: z.enum(['close', 'far'])
});

const evalQuestionSchema = z.discriminatedUnion('isCovered', [coveredQuestionSchema, uncoveredQuestionSchema]);

export type EvalQuestion = z.infer<typeof evalQuestionSchema>;

const hasUniqueIds = (questions: EvalQuestion[]) => {
  const ids = new Set(questions.map(({ id }) => id));

  return ids.size === questions.length;
};

const questionSetSchema = z.strictObject({
  /** Goes to every report: results of different versions are not comparable. */
  version: z.string().min(1),
  /** The section of the handbook that must be loaded. */
  section: z.string().min(1),
  questions: z.array(evalQuestionSchema).min(1).refine(hasUniqueIds, { error: 'two questions have the same id' })
});

export type QuestionSet = z.infer<typeof questionSetSchema>;

export const parseQuestionSet = (rawText: string): QuestionSet => {
  const rawQuestionSet: unknown = JSON.parse(rawText);

  return questionSetSchema.parse(rawQuestionSet);
};

export const readQuestionSet = async (filePath: string) => {
  const rawText = await readFile(filePath, 'utf8');

  return parseQuestionSet(rawText);
};
