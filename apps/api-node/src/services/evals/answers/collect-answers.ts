import type { EvalQuestion } from '@/services/evals/question-set';
import type { JsonModel, LlmPrice } from '@/types/llm';
import { estimateCost } from '@/utils/estimate-cost';
import { runInParallel } from '@/utils/run-in-parallel';

import type { AnswerClient } from './answer-client';
import { judgeAnswer } from './judge-answer';
import {
  type AnswerRecord,
  answerRecordSchema,
  appendRecord,
  readRecords,
  type VerdictRecord,
  verdictRecordSchema
} from './run-records';

// Nobody measures the time of the judge, so it does not have to go one by one; far below the limits of Tier 1.
const PARALLEL_VERDICTS = 5;

/** What the answers must be made with; an answer of another model or prompt stops the run. */
export type AnswerSetup = {
  model: string;
  promptVersion: string;
  price: LlmPrice;
  partLimit: number;
  relevanceThreshold: number;
};

type AskOptions = {
  client: AnswerClient;
  question: EvalQuestion;
  setup: AnswerSetup;
};

type AnswersOptions = Omit<AskOptions, 'question'> & {
  questions: EvalQuestion[];
  filePath: string;
  onSaved: (id: string) => void;
};

type VerdictsOptions = {
  judge: JsonModel;
  questions: EvalQuestion[];
  answers: AnswerRecord[];
  filePath: string;
  onSaved: (id: string) => void;
};

type PartsCheck = {
  answer: Awaited<ReturnType<AnswerClient['askQuestion']>>;
  parts: AnswerRecord['parts'];
};

/** /api/ask names only the pages it used; they must be the pages of the parts we give to the judge. */
const hasSameParts = ({ answer, parts }: PartsCheck) => {
  if (!answer.usage) {
    return parts.length === 0;
  }

  // The model refused, so there are no sources to compare with.
  if (!answer.isCovered) {
    return parts.length > 0;
  }

  const partPages = new Set(parts.map((part) => part.url));
  const sourcePages = new Set(answer.sources.map((source) => source.url));

  return partPages.size === sourcePages.size && [...partPages].every((page) => sourcePages.has(page));
};

const askQuestion = async ({ client, question, setup }: AskOptions): Promise<AnswerRecord> => {
  const answer = await client.askQuestion(question.question);
  const foundParts = await client.findParts({ question: question.question, limit: setup.partLimit });
  const parts = foundParts.filter((part) => part.score >= setup.relevanceThreshold);
  const { text, isCovered, isCutOff, usage, firstTextMs, totalMs } = answer;

  if (usage && (usage.model !== setup.model || usage.promptVersion !== setup.promptVersion)) {
    const message = `${question.id} was answered by ${usage.model} with ${usage.promptVersion}, not by ${setup.model} with ${setup.promptVersion}`;

    throw new Error(message);
  }

  if (!hasSameParts({ answer, parts })) {
    const message = `${question.id}: the search gave other parts than the answer used`;

    throw new Error(message);
  }

  const costUsd = usage ? estimateCost({ usage, price: setup.price }) : 0;

  return { id: question.id, text, isCovered, isCutOff, usage, costUsd, firstTextMs, totalMs, parts };
};

/**
 * Asks the questions that have no saved answer yet, and returns the answers of all of them.
 * One after another: we measure their time, and answers written side by side would slow each other down.
 */
export const collectAnswers = async ({ client, questions, setup, filePath, onSaved }: AnswersOptions) => {
  const savedAnswers = await readRecords({ filePath, schema: answerRecordSchema });
  const savedIds = new Set(savedAnswers.map((answer) => answer.id));
  const answers = [...savedAnswers];

  for (const question of questions) {
    if (!savedIds.has(question.id)) {
      const record = await askQuestion({ client, question, setup });

      await appendRecord({ filePath, record });
      answers.push(record);
      onSaved(question.id);
    }
  }

  return answers;
};

/** Judges the given answers that have no saved verdict yet; a refusal has no text to judge. */
export const collectVerdicts = async ({ judge, questions, answers, filePath, onSaved }: VerdictsOptions) => {
  const savedVerdicts = await readRecords({ filePath, schema: verdictRecordSchema });
  const savedIds = new Set(savedVerdicts.map((verdict) => verdict.id));
  const answersById = new Map(answers.map((answer) => [answer.id, answer]));
  const verdicts: VerdictRecord[] = [...savedVerdicts];

  const judgeQuestion = async (question: EvalQuestion) => {
    const answer = answersById.get(question.id);

    if (!answer?.isCovered || savedIds.has(question.id)) {
      return;
    }

    const keyFacts = question.isCovered ? question.keyFacts : [];
    const judged = await judgeAnswer({
      judge,
      question: question.question,
      answer: answer.text,
      keyFacts,
      parts: answer.parts
    });
    const record = { id: question.id, ...judged };

    await appendRecord({ filePath, record });
    verdicts.push(record);
    onSaved(question.id);
  };

  await runInParallel({ items: questions, limit: PARALLEL_VERDICTS, handleItem: judgeQuestion });

  return verdicts;
};
