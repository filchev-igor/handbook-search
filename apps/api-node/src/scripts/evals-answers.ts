// The parts of `pnpm evals` that need answers: `--only answers` (paid) and `--only compare` (free, from saved runs).
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';

import { ANSWER_PROMPT_VERSION } from '@/prompts/answer-prompt';
import { createAnswerClient } from '@/services/evals/answers/answer-client';
import { collectAnswers, collectVerdicts } from '@/services/evals/answers/collect-answers';
import { planAnswers } from '@/services/evals/answers/plan-answers';
import { type PreparedRun, prepareRun, readSavedRun, type RunOptions } from '@/services/evals/answers/prepare-run';
import { REPORTS_DIRECTORY, RUNS_DIRECTORY } from '@/services/evals/eval-paths';
import { openBackend } from '@/services/evals/open-backend';
import type { EvalQuestion, QuestionSet } from '@/services/evals/question-set';
import { formatAnswerReport } from '@/services/evals/report-formats/format-answer-report';
import { formatComparisonReport } from '@/services/evals/report-formats/format-comparison-report';
import { measureAnswers } from '@/services/evals/scores/measure-answers';
import { summarizeAnswersByDifficulty, summarizeRefusals } from '@/services/evals/scores/summarize-answers';

const COMPARED_PROMPTS = { base: 'answer-v2', other: 'answer-v3' };
// Two runs of each prompt: the answers change a little by chance, and one run cannot show how much.
const COMPARED_RUN_LABELS = ['1', '2'] as const;

type AnswerEvalsOptions = RunOptions & {
  /** A trial run on some questions; they stay saved, so the full run does not pay for them again. */
  questionIds: string[] | null;
  isConfirmed: boolean;
};

type SelectionOptions = {
  questionSet: QuestionSet;
  questionIds: string[] | null;
};

type PaidRunOptions = {
  backend: RunOptions['backend'];
  config: RunOptions['config'];
  run: PreparedRun;
  questions: EvalQuestion[];
};

type ReportFile = {
  name: string;
  report: string;
};

const saveReport = async ({ name, report }: ReportFile) => {
  const reportPath = path.join(REPORTS_DIRECTORY, name);

  await mkdir(REPORTS_DIRECTORY, { recursive: true });
  await writeFile(reportPath, report);
  console.log('Report:', reportPath);
};

const selectQuestions = ({ questionSet, questionIds }: SelectionOptions) => {
  if (!questionIds) {
    return questionSet.questions;
  }

  const questions = questionSet.questions.filter(({ id }) => questionIds.includes(id));

  if (questions.length !== questionIds.length) {
    const message = `Some of these ids are not in ${questionSet.version}: ${questionIds.join(', ')}`;

    throw new Error(message);
  }

  return questions;
};

const answerQuestions = async ({ backend, config, run, questions }: PaidRunOptions) => {
  const { partLimit, relevanceThreshold } = run.info;
  const { model, price } = run.llm;
  const setup = { model, price, promptVersion: ANSWER_PROMPT_VERSION, partLimit, relevanceThreshold };
  const server = await openBackend({ backend, config: { ...config, ANSWER_PART_LIMIT: partLimit } });

  const printProgress = (id: string) => {
    console.log('saved', id);
  };

  try {
    const client = createAnswerClient(server.baseUrl);
    const answers = await collectAnswers({
      client,
      questions,
      setup,
      filePath: run.answersPath,
      onSaved: printProgress
    });

    console.log('Answers are ready, now the judge');
    await collectVerdicts({
      judge: run.judge,
      questions,
      answers,
      filePath: run.verdictsPath,
      onSaved: printProgress
    });
  } finally {
    await server.close();
  }
};

export const runAnswerEvals = async ({ questionIds, isConfirmed, ...options }: AnswerEvalsOptions) => {
  const { backend, config, questionSet, database, partLimit } = options;
  const run = prepareRun(options);
  const questions = selectQuestions({ questionSet, questionIds });
  const savedRun = await readSavedRun(run);
  const prices = { answerPrice: run.llm.price, judgePrice: run.judge.price };
  const plan = planAnswers({ ...savedRun, ...prices, questions, partLimit });

  console.log({ backend, database, answers: run.llm.model, judge: run.judge.model, partLimit, ...plan });

  if (!isConfirmed) {
    console.log('Nothing was sent. Add --yes to start.');

    return;
  }

  await answerQuestions({ backend, config, run, questions });

  const finishedRun = await readSavedRun(run);
  const rows = measureAnswers({ questions, ...finishedRun });
  const summaries = summarizeAnswersByDifficulty(rows);
  const refusals = summarizeRefusals(rows);

  console.table(summaries);
  console.table(refusals);

  if (questionIds) {
    console.log('A trial run, so no report. Saved in', RUNS_DIRECTORY);

    return;
  }

  const report = formatAnswerReport({ run: run.info, rows });

  await saveReport({ name: run.reportName, report });
};

/** Compares two prompts by all their finished runs; everything else in the runs is the same. */
export const compareAnswerEvals = async (options: Omit<RunOptions, 'runLabel' | 'promptVersion'>) => {
  const { questionSet, date, database } = options;

  const readRuns = async (promptVersion: string) => {
    const preparedRuns = COMPARED_RUN_LABELS.map((runLabel) => prepareRun({ ...options, promptVersion, runLabel }));
    const savedRuns = await Promise.all(preparedRuns.map((run) => readSavedRun(run)));
    const runs = savedRuns.map((savedRun) => measureAnswers({ questions: questionSet.questions, ...savedRun }));
    const { info } = prepareRun({ ...options, promptVersion, runLabel: COMPARED_RUN_LABELS[0] });

    return { info, runs };
  };

  const base = await readRuns(COMPARED_PROMPTS.base);
  const other = await readRuns(COMPARED_PROMPTS.other);
  const promptNames = `${COMPARED_PROMPTS.base}-and-${COMPARED_PROMPTS.other}`;
  const name = `${date}-answers-${database}-${questionSet.version}-${promptNames}-compared.md`;
  const report = formatComparisonReport({ base, other });

  await saveReport({ name, report });
};
