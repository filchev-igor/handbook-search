// `pnpm --filter ./apps/api-node ingest <folder> [--database <name>] [--chunk-size <tokens>]`: reads a folder of the
// handbook into documents and chunks. The options are for the experiments of the evals.
import path from 'node:path';
import { parseArgs } from 'node:util';

import { z } from 'zod';

import { parseConfig } from '@/config';
import { createDatabaseConnection } from '@/db/client';
import { ingestFolder, type IngestReport, type PageOutcome } from '@/services/ingest/ingest-folder';
import { CHUNK_SIZE_TOKENS } from '@/utils/chunk-page';
import { readErrorReason } from '@/utils/read-error-reason';
import { replaceDatabaseName } from '@/utils/replace-database-name';

const USAGE =
  'Usage: pnpm --filter ./apps/api-node ingest <folder inside the "content" folder of the handbook> [--database <name>] [--chunk-size <tokens>]';
const MIN_CHUNK_SIZE_TOKENS = 50;
const MAX_CHUNK_SIZE_TOKENS = 2_000;

const optionsSchema = z.object({
  folder: z.string({ error: USAGE }).min(1),
  database: z.string().optional(),
  chunkSizeTokens: z.coerce.number().int().min(MIN_CHUNK_SIZE_TOKENS).max(MAX_CHUNK_SIZE_TOKENS).optional()
});

type IngestOptions = z.infer<typeof optionsSchema>;

// A new chunk size replaces every chunk of a database, and its vectors, which cost money, go with them.
const isMainDatabaseAtRisk = ({ database, chunkSizeTokens = CHUNK_SIZE_TOKENS }: IngestOptions) => {
  const isMainDatabase = database === undefined || database === 'handbook';

  return isMainDatabase && chunkSizeTokens !== CHUNK_SIZE_TOKENS;
};

const readOptions = () => {
  const { values, positionals } = parseArgs({
    allowPositionals: true,
    options: { database: { type: 'string' }, 'chunk-size': { type: 'string' } }
  });
  const options = optionsSchema.parse({
    folder: positionals[0],
    database: values.database,
    chunkSizeTokens: values['chunk-size']
  });

  if (isMainDatabaseAtRisk(options)) {
    throw new Error('Another chunk size needs a database of its own: add --database handbook_<name>');
  }

  return options;
};

const countByStatus = (outcomes: PageOutcome[], status: PageOutcome['status']) => {
  return outcomes.filter((outcome) => outcome.status === status).length;
};

const printReport = ({ outcomes, deletedPaths }: IngestReport) => {
  const chunkCount = outcomes.reduce((total, outcome) => total + outcome.chunkCount, 0);
  const emptyPages = outcomes.filter((outcome) => outcome.status !== 'failed' && outcome.chunkCount === 0);
  const failedPages = outcomes.filter((outcome) => outcome.status === 'failed');

  console.table({
    pages: outcomes.length,
    added: countByStatus(outcomes, 'added'),
    changed: countByStatus(outcomes, 'changed'),
    unchanged: countByStatus(outcomes, 'unchanged'),
    failed: failedPages.length,
    deleted: deletedPaths.length,
    chunks: chunkCount,
    'pages without text': emptyPages.length
  });

  for (const { sourcePath, skippedIncludes } of outcomes) {
    for (const includePath of skippedIncludes) {
      console.warn('Warning:', sourcePath, '- skipped an include deeper than one level:', includePath);
    }
  }

  for (const { sourcePath, reason } of failedPages) {
    console.error('Failed:', sourcePath, '-', reason);
  }
};

const runIngest = async () => {
  const { folder: folderArgument, database: databaseName, chunkSizeTokens } = readOptions();
  // pnpm starts the script in apps/api-node; INIT_CWD is the folder where the command was typed.
  const startDirectory = process.env.INIT_CWD ?? process.cwd();
  const folder = path.resolve(startDirectory, folderArgument);
  const config = parseConfig(process.env);
  const databaseUrl = replaceDatabaseName({ databaseUrl: config.DATABASE_URL, databaseName });
  const connection = createDatabaseConnection(databaseUrl);

  try {
    const report = await ingestFolder({ database: connection.database, folder, chunkSizeTokens });
    const hasFailedPages = report.outcomes.some((outcome) => outcome.status === 'failed');

    printReport(report);

    return !hasFailedPages;
  } finally {
    await connection.close();
  }
};

try {
  const isComplete = await runIngest();
  const exitCode = isComplete ? 0 : 1;

  process.exit(exitCode);
} catch (error) {
  const reason = readErrorReason(error);

  console.error('Ingest stopped:', reason);
  process.exit(1);
}
