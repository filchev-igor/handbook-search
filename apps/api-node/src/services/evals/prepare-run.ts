import path from 'node:path';

import { createLlmClient } from '@/clients/create-llm-client';
import { createGeminiJudge } from '@/clients/gemini-judge';
import { type Config, ConfigError } from '@/config';
import { ANSWER_PROMPT_VERSION } from '@/prompts/answer-prompt';
import { JUDGE_PROMPT_VERSION } from '@/prompts/judge-prompt';

import { RUNS_DIRECTORY } from './eval-paths';
import type { AnswerRunInfo } from './format-answer-report';
import type { QuestionSet } from './question-set';
import { answerRecordSchema, readRecords, verdictRecordSchema } from './run-records';

export type RunOptions = {
  config: Config;
  questionSet: QuestionSet;
  backend: string;
  database: string;
  date: string;
  /** Another label is another independent run: it shows how much the answers change by chance. */
  runLabel: string;
  partLimit: number;
};

const createJudge = ({ GEMINI_API_KEY }: Config) => {
  if (!GEMINI_API_KEY) {
    throw new ConfigError('Invalid configuration:\n  GEMINI_API_KEY: required for the judge of the evals');
  }

  return createGeminiJudge({ apiKey: GEMINI_API_KEY });
};

/** Everything that changes the answers is in the name of their file, so two different runs never mix. */
export const prepareRun = ({ config, questionSet, backend, database, date, runLabel, partLimit }: RunOptions) => {
  const judge = createJudge(config);
  const llm = createLlmClient(config);
  const relevanceThreshold = config.RELEVANCE_THRESHOLD;
  // `qwen3.5:4b`: a colon is not allowed in file names on Windows.
  const modelName = llm.model.replaceAll(':', '-');
  const variant = `threshold-${String(relevanceThreshold)}_parts-${String(partLimit)}_run-${runLabel}`;
  const answersName = [backend, database, questionSet.version, modelName, ANSWER_PROMPT_VERSION, variant].join('_');
  const answersFile = `${answersName}.jsonl`;
  const verdictsFile = `${answersName}_${judge.model}_${JUDGE_PROMPT_VERSION}.jsonl`;

  const info: AnswerRunInfo = {
    date,
    backend,
    database,
    questionsVersion: questionSet.version,
    answerModel: llm.model,
    answerPromptVersion: ANSWER_PROMPT_VERSION,
    judgeModel: judge.model,
    judgePromptVersion: JUDGE_PROMPT_VERSION,
    partLimit,
    relevanceThreshold,
    runLabel
  };

  return {
    judge,
    llm,
    info,
    answersPath: path.join(RUNS_DIRECTORY, answersFile),
    verdictsPath: path.join(RUNS_DIRECTORY, verdictsFile)
  };
};

export type PreparedRun = ReturnType<typeof prepareRun>;

export const readSavedRun = async ({ answersPath, verdictsPath }: PreparedRun) => {
  const answers = await readRecords({ filePath: answersPath, schema: answerRecordSchema });
  const verdicts = await readRecords({ filePath: verdictsPath, schema: verdictRecordSchema });

  return { answers, verdicts };
};
