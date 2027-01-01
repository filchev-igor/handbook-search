// `pnpm restore:backup [<backup>] --database <name>`: downloads a backup (the newest one without a name), checks the SHA-256
// sums, restores one database and runs Flyway. The database must be missing or empty.
import { parseArgs } from 'node:util';

import { parseConfig } from '@/config';
import { restoreBackup } from '@/services/backup/restore-backup';
import { readErrorReason } from '@/utils/read-error-reason';
import { checkDatabaseName } from '@/utils/replace-database-name';

import { createBackupTools } from './run-backup';

const MS_PER_SECOND = 1_000;

const readOptions = () => {
  const { values, positionals } = parseArgs({ allowPositionals: true, options: { database: { type: 'string' } } });

  if (values.database === undefined) {
    throw new Error('Usage: pnpm restore:backup [<backup>] --database <name>');
  }

  checkDatabaseName(values.database);

  return { backupName: positionals[0], databaseName: values.database };
};

try {
  const startedAt = performance.now();
  const options = readOptions();
  const config = parseConfig(process.env);
  const tools = createBackupTools(config);
  const { name, directory, rowCounts } = await restoreBackup({ ...tools, ...options });
  const elapsedSeconds = (performance.now() - startedAt) / MS_PER_SECOND;
  const seconds = Math.round(elapsedSeconds);

  console.log('Restored', options.databaseName, 'from', name, { seconds, ...rowCounts });
  console.log('The eval runs and the pages of the handbook are in', directory);
} catch (error) {
  const reason = readErrorReason(error);

  console.error('Restore failed:', reason);
  process.exit(1);
}
