// `pnpm backup [--handbook <folder>]`: a backup by hand. Ingest, embed and evals make one themselves after a change.
// --handbook saves the pages again; they must be the ones that the main database was made from.
import path from 'node:path';
import { parseArgs } from 'node:util';

import { parseConfig } from '@/config';
import { readErrorReason } from '@/utils/read-error-reason';

import { runBackup } from './run-backup';

const readHandbookFolder = () => {
  const { values } = parseArgs({ options: { handbook: { type: 'string' } } });
  // pnpm starts the script in apps/api-node; INIT_CWD is the folder where the command was typed.
  const startDirectory = process.env.INIT_CWD ?? process.cwd();

  return values.handbook === undefined ? undefined : path.resolve(startDirectory, values.handbook);
};

try {
  const handbookFolder = readHandbookFolder();
  const config = parseConfig(process.env);

  await runBackup({ config, handbookFolder });
} catch (error) {
  const reason = readErrorReason(error);

  console.error('Backup failed:', reason);
  process.exit(1);
}
