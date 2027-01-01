// `pnpm --filter ./apps/api-node embed [--database <name>] [--limit <chunks>] [--yes]`: makes the missing vectors.
// Without --yes it only prints the estimate and calls nobody.
import { parseArgs } from 'node:util';

import { z } from 'zod';

import { createEmbedder } from '@/clients/create-embedder';
import { UpstreamError } from '@/clients/upstream-error';
import { parseConfig } from '@/config';
import { createDatabaseConnection } from '@/db/client';
import { type BatchReport, embedChunks } from '@/services/embedding/embed-chunks';
import { type EmbeddingPlan, planEmbedding } from '@/services/embedding/plan-embedding';
import { readErrorReason } from '@/utils/read-error-reason';
import { replaceDatabaseName } from '@/utils/replace-database-name';

import { backUpAfterChange } from './run-backup';

const USD_DECIMALS = 3;

const optionsSchema = z.object({
  database: z.string().optional(),
  limit: z.coerce.number().int().positive().optional(),
  yes: z.boolean().default(false)
});

type PlanReport = {
  plan: EmbeddingPlan;
  embeddingModel: string;
};

const readOptions = () => {
  const { values } = parseArgs({
    options: { database: { type: 'string' }, limit: { type: 'string' }, yes: { type: 'boolean' } }
  });

  return optionsSchema.parse(values);
};

const printPlan = ({ plan, embeddingModel }: PlanReport) => {
  console.table({
    model: embeddingModel,
    chunks: plan.chunkCount,
    calls: plan.batchCount,
    'tokens (estimate)': plan.tokenEstimate,
    'minutes (at least)': plan.minutesEstimate ?? 'unknown, runs on this machine',
    'USD (estimate)': plan.usdEstimate.toFixed(USD_DECIMALS)
  });
};

const runEmbed = async () => {
  const options = readOptions();
  const config = parseConfig(process.env);
  const embedder = createEmbedder(config);
  const databaseUrl = replaceDatabaseName({ databaseUrl: config.DATABASE_URL, databaseName: options.database });
  const connection = createDatabaseConnection(databaseUrl);
  const { database } = connection;

  try {
    const plan = await planEmbedding({ database, embedder, chunkLimit: options.limit });

    printPlan({ plan, embeddingModel: embedder.embeddingModel });

    if (!options.yes) {
      console.log('Nothing was sent. Add --yes to start.');

      return;
    }

    let savedBatchCount = 0;

    const handleBatchSave = ({ batchNumber, chunkCount, tokenCount, latencyMs }: BatchReport) => {
      savedBatchCount += 1;
      console.log('Call', batchNumber, 'of', plan.batchCount, { chunkCount, tokenCount, latencyMs });
    };

    try {
      await embedChunks({ database, embedder, plan, onBatchSaved: handleBatchSave });
      console.log('Done.');
    } finally {
      // Also after an error: the saved vectors are already paid.
      await backUpAfterChange({ config, databaseUrl, hasChanges: savedBatchCount > 0 });
    }
  } finally {
    await connection.close();
  }
};

try {
  await runEmbed();
} catch (error) {
  // The message of a provider's error is already short and says more than its cause.
  const reason = error instanceof UpstreamError ? error.message : readErrorReason(error);

  console.error('Embedding stopped:', reason);
  console.error('Saved batches stay; run the command again to go on.');
  process.exit(1);
}
