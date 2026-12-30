// `pnpm start:e2e <folder>`, started by Playwright, and `pnpm dev:fake`, started by hand to look at the page:
// the real app over the test database, with fake providers.
import path from 'node:path';

import { assembleApp } from '@/assemble-app';
import { createEmbedder } from '@/clients/create-embedder';
import { type Config, parseConfig } from '@/config';
import { createDatabaseConnection, type DatabaseConnection } from '@/db/client';
import { documents } from '@/db/schema';
import { findTestDatabaseUrl } from '@/db/test-database';
import { listenUntilSignal } from '@/listen-until-signal';
import { embedChunks } from '@/services/embedding/embed-chunks';
import { planEmbedding } from '@/services/embedding/plan-embedding';
import { ingestFolder } from '@/services/ingest/ingest-folder';

const E2E_API_PORT = '3100';

type LoadOptions = {
  database: DatabaseConnection['database'];
  config: Config;
  folder: string;
};

const loadTestPages = async ({ database, config, folder }: LoadOptions) => {
  const embedder = createEmbedder(config);

  // Pages left by a run that was killed.
  await database.delete(documents);
  await ingestFolder({ database, folder });

  const plan = await planEmbedding({ database, embedder });

  await embedChunks({ database, embedder, plan, onBatchSaved: () => undefined });
};

const [folderArgument] = process.argv.slice(2);
const testDatabaseUrl = findTestDatabaseUrl(process.env);

if (!folderArgument || !testDatabaseUrl) {
  throw new Error('The end-to-end tests need a folder of pages and TEST_DATABASE_URL (see README.md)');
}

// Only these settings: the keys of the real providers never reach the app, so a test cannot make a paid call.
const config = parseConfig({
  DATABASE_URL: testDatabaseUrl,
  API_PORT: E2E_API_PORT,
  LOG_LEVEL: 'info',
  EMBEDDING_PROVIDER: 'fake',
  LLM_PROVIDER: 'fake'
});
const connection = createDatabaseConnection(config.DATABASE_URL);
const folder = path.resolve(folderArgument);

await loadTestPages({ database: connection.database, config, folder });

const app = assembleApp(config);

// The database tests of Vitest expect empty tables.
const removeTestPages = async () => {
  await connection.database.delete(documents);
  await connection.close();
};

app.addHook('onClose', removeTestPages);

await listenUntilSignal({ app, config });
