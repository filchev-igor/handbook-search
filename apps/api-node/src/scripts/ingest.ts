// `pnpm --filter ./apps/api-node ingest <folder>`: reads a folder of the handbook into documents and chunks.
import path from 'node:path';

import { parseConfig } from '@/config';
import { createDatabaseConnection } from '@/db/client';
import { ingestFolder, type IngestReport, type PageOutcome } from '@/services/ingest/ingest-folder';

const USAGE = 'Usage: pnpm --filter ./apps/api-node ingest <folder inside the "content" folder of the handbook>';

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

/** The database driver puts the whole query with the page text into its message; the cause holds the short reason. */
const readReason = (error: unknown) => {
  if (!(error instanceof Error)) {
    return 'Unknown error';
  }

  return error.cause instanceof Error ? error.cause.message : error.message;
};

const runIngest = async (folderArgument: string) => {
  // pnpm starts the script in apps/api-node; INIT_CWD is the folder where the command was typed.
  const startDirectory = process.env.INIT_CWD ?? process.cwd();
  const folder = path.resolve(startDirectory, folderArgument);
  const config = parseConfig(process.env);
  const connection = createDatabaseConnection(config.DATABASE_URL);

  try {
    const report = await ingestFolder({ database: connection.database, folder });
    const hasFailedPages = report.outcomes.some((outcome) => outcome.status === 'failed');

    printReport(report);

    return !hasFailedPages;
  } finally {
    await connection.close();
  }
};

const [folderArgument] = process.argv.slice(2);

if (!folderArgument) {
  console.error(USAGE);
  process.exit(1);
}

try {
  const isComplete = await runIngest(folderArgument);
  const exitCode = isComplete ? 0 : 1;

  process.exit(exitCode);
} catch (error) {
  const reason = readReason(error);

  console.error('Ingest stopped:', reason);
  process.exit(1);
}
