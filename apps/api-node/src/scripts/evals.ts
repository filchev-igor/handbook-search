// `pnpm evals --backend node|laravel --only search|answers|compare [--database <name>] [--yes]`: runs the question set and writes
// a report to evals/reports/. Without --yes it only says how many paid calls it will make.
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { parseArgs } from 'node:util';

import { z } from 'zod';

import { type Config, parseConfig } from '@/config';
import { measureDirectory } from '@/services/backup/measure-directory';
import { createAnswerClient } from '@/services/evals/answers/answer-client';
import { checkVectors } from '@/services/evals/check-vectors';
import { QUESTIONS_FILE, REPORTS_DIRECTORY, RUNS_DIRECTORY } from '@/services/evals/eval-paths';
import { type BackendName, openBackend } from '@/services/evals/open-backend';
import { type QuestionSet, readQuestionSet } from '@/services/evals/question-set';
import { formatSearchReport } from '@/services/evals/search/format-search-report';
import { measureQuestion, type SearchRow, summarizeByDifficulty } from '@/services/evals/search/measure-search';
import { readErrorReason } from '@/utils/read-error-reason';
import { replaceDatabaseName } from '@/utils/replace-database-name';

import { compareAnswerEvals, runAnswerEvals } from './evals-answers';
import { backUpAfterChange } from './run-backup';

const MAX_PARTS = 20;

const rawOptionsSchema = z.object({
  backend: z.enum(['node', 'laravel']),
  only: z.enum(['search', 'answers', 'compare']),
  database: z.string().optional(),
  /** For `answers` and `compare`: how many parts, at most, the model gets; without it the config decides. */
  parts: z.coerce.number().int().min(1).max(MAX_PARTS).optional(),
  /** For `answers`: a trial run on these ids, with commas between them. */
  questions: z.string().min(1).optional(),
  run: z
    .string()
    .regex(/^[a-z0-9-]+$/)
    .default('1'),
  yes: z.boolean().default(false)
});

// The container of Laravel has its own settings (from `.env` through compose), so these options would only change the name
// of the report and not what is measured.
const optionsSchema = rawOptionsSchema.refine(
  ({ backend, database, parts }) => backend === 'node' || (database === undefined && parts === undefined),
  { error: '--database and --parts work only with --backend node' }
);

type SearchRunOptions = {
  backend: BackendName;
  config: Config;
  questionSet: QuestionSet;
};

type SearchEvalsOptions = SearchRunOptions & {
  database: string;
  date: string;
  isConfirmed: boolean;
};

const readOptions = () => {
  const { values } = parseArgs({
    options: {
      backend: { type: 'string' },
      only: { type: 'string' },
      database: { type: 'string' },
      parts: { type: 'string' },
      questions: { type: 'string' },
      run: { type: 'string' },
      yes: { type: 'boolean' }
    }
  });

  return optionsSchema.parse(values);
};

const searchQuestions = async ({ backend, config, questionSet }: SearchRunOptions) => {
  const server = await openBackend({ backend, config });
  const client = createAnswerClient(server.baseUrl);
  const rows: SearchRow[] = [];

  try {
    for (const question of questionSet.questions) {
      const parts = await client.findParts({ question: question.question, limit: MAX_PARTS });

      if (parts.length === 0) {
        throw new Error('The search found nothing: does api-laravel use the main database and the real providers?');
      }

      const row = measureQuestion({ question, parts });

      rows.push(row);
    }
  } finally {
    await server.close();
  }

  return rows;
};

const runSearchEvals = async (options: SearchEvalsOptions) => {
  const { config, questionSet, backend, database, date, isConfirmed } = options;
  const { chunkCount, embeddingModel } = await checkVectors(config);

  console.log({ backend, database, embeddingModel, chunkCount, 'embedding calls': questionSet.questions.length });

  if (!isConfirmed) {
    console.log('Nothing was sent. Add --yes to start.');

    return;
  }

  const rows = await searchQuestions({ backend, config, questionSet });
  const run = { date, backend, database, embeddingModel, chunkCount, questionsVersion: questionSet.version };
  // With the version: results of two question sets are not comparable, so one must not replace the other.
  const reportName = `${date}-search-${backend}-${database}-${questionSet.version}.md`;
  const reportPath = path.join(REPORTS_DIRECTORY, reportName);
  const report = formatSearchReport({ run, rows });

  await mkdir(REPORTS_DIRECTORY, { recursive: true });
  await writeFile(reportPath, report);

  const summaries = summarizeByDifficulty(rows);

  console.table(summaries);
  console.log('Report:', reportPath);
};

const runEvals = async () => {
  const options = readOptions();
  const { backend, only, database: databaseName, parts, questions, run: runLabel, yes: isConfirmed } = options;
  const environmentConfig = parseConfig(process.env);
  const databaseUrl = replaceDatabaseName({ databaseUrl: environmentConfig.DATABASE_URL, databaseName });
  const config = { ...environmentConfig, DATABASE_URL: databaseUrl };
  const database = new URL(databaseUrl).pathname.slice(1);
  const questionSet = await readQuestionSet(QUESTIONS_FILE);
  const date = new Date().toISOString().slice(0, 'YYYY-MM-DD'.length);
  const context = { config, questionSet, backend, database, date };

  if (only === 'search') {
    await runSearchEvals({ ...context, isConfirmed });

    return;
  }

  const partLimit = parts ?? config.ANSWER_PART_LIMIT;

  if (only === 'compare') {
    await compareAnswerEvals({ ...context, partLimit });

    return;
  }

  await checkVectors(config);

  // The runs only grow: every paid answer and verdict adds a line.
  const sizeBefore = await measureDirectory(RUNS_DIRECTORY);

  try {
    await runAnswerEvals({
      ...context,
      runLabel,
      partLimit,
      questionIds: questions?.split(',') ?? null,
      isConfirmed
    });
  } finally {
    // Also after an error: the saved answers are already paid.
    const sizeAfter = await measureDirectory(RUNS_DIRECTORY);

    await backUpAfterChange({ config, databaseUrl, hasChanges: sizeAfter > sizeBefore });
  }
};

try {
  await runEvals();
} catch (error) {
  const reason = readErrorReason(error);

  console.error('Evals stopped:', reason);
  process.exit(1);
}
