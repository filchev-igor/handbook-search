// `pnpm evals --backend node --only search [--database <name>] [--yes]`: runs the question set and writes a report to
// evals/reports/. Without --yes it only says how many paid calls it will make.
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { parseArgs } from 'node:util';

import { z } from 'zod';

import { assembleApp } from '@/assemble-app';
import { createEmbedder } from '@/clients/create-embedder';
import { type Config, parseConfig } from '@/config';
import { createDatabaseConnection } from '@/db/client';
import { countPendingChunks } from '@/db/embedding-store';
import { chunks } from '@/db/schema';
import { QUESTIONS_FILE, REPORTS_DIRECTORY } from '@/services/evals/eval-paths';
import { formatSearchReport } from '@/services/evals/format-search-report';
import { measureQuestion, type SearchRow, summarizeByDifficulty } from '@/services/evals/measure-search';
import { createNodeSearch } from '@/services/evals/node-backend';
import { type QuestionSet, readQuestionSet } from '@/services/evals/question-set';
import { readErrorReason } from '@/utils/read-error-reason';
import { replaceDatabaseName } from '@/utils/replace-database-name';

const optionsSchema = z.object({
  // `laravel` comes in stage 8, the answers and the judge in the next PR of stage 7.
  backend: z.enum(['node']),
  only: z.enum(['search']),
  database: z.string().optional(),
  yes: z.boolean().default(false)
});

type SearchRunOptions = {
  config: Config;
  questionSet: QuestionSet;
};

const readOptions = () => {
  const { values } = parseArgs({
    options: {
      backend: { type: 'string' },
      only: { type: 'string' },
      database: { type: 'string' },
      yes: { type: 'boolean' }
    }
  });

  return optionsSchema.parse(values);
};

/** Without this check a database with half of its vectors would give a low hit rate that means nothing. */
const readChunkCount = async (config: Config) => {
  const { embeddingModel } = createEmbedder(config);
  const connection = createDatabaseConnection(config.DATABASE_URL);

  try {
    const pending = await countPendingChunks({ database: connection.database, embeddingModel });
    const chunkCount = await connection.database.$count(chunks);

    if (chunkCount === 0 || pending.chunkCount > 0) {
      const message = `${String(pending.chunkCount)} of ${String(chunkCount)} chunks have no vector of ${embeddingModel}; run embed first`;

      throw new Error(message);
    }

    return { chunkCount, embeddingModel };
  } finally {
    await connection.close();
  }
};

const searchQuestions = async ({ config, questionSet }: SearchRunOptions) => {
  const app = assembleApp({ ...config, LOG_LEVEL: 'warn' });
  const searchParts = createNodeSearch(app);
  const rows: SearchRow[] = [];

  try {
    for (const question of questionSet.questions) {
      const parts = await searchParts(question.question);
      const row = measureQuestion({ question, parts });

      rows.push(row);
    }
  } finally {
    await app.close();
  }

  return rows;
};

const runEvals = async () => {
  const { backend, database: databaseName, yes: isConfirmed } = readOptions();
  const environmentConfig = parseConfig(process.env);
  const databaseUrl = replaceDatabaseName({ databaseUrl: environmentConfig.DATABASE_URL, databaseName });
  const config = { ...environmentConfig, DATABASE_URL: databaseUrl };
  const database = new URL(databaseUrl).pathname.slice(1);
  const questionSet = await readQuestionSet(QUESTIONS_FILE);
  const { chunkCount, embeddingModel } = await readChunkCount(config);

  console.log({ database, embeddingModel, chunkCount, 'embedding calls': questionSet.questions.length });

  if (!isConfirmed) {
    console.log('Nothing was sent. Add --yes to start.');

    return;
  }

  const rows = await searchQuestions({ config, questionSet });
  const date = new Date().toISOString().slice(0, 'YYYY-MM-DD'.length);
  const run = { date, backend, database, embeddingModel, chunkCount, questionsVersion: questionSet.version };
  // With the version: results of two question sets are not comparable, so one must not replace the other.
  const reportName = `${date}-search-${database}-${questionSet.version}.md`;
  const reportPath = path.join(REPORTS_DIRECTORY, reportName);
  const report = formatSearchReport({ run, rows });

  await mkdir(REPORTS_DIRECTORY, { recursive: true });
  await writeFile(reportPath, report);

  const summaries = summarizeByDifficulty(rows);

  console.table(summaries);
  console.log('Report:', reportPath);
};

try {
  await runEvals();
} catch (error) {
  const reason = readErrorReason(error);

  console.error('Evals stopped:', reason);
  process.exit(1);
}
