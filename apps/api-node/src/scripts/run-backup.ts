// The backup of `pnpm backup` and the one that ingest, embed and evals start themselves after a change.
import { homedir } from 'node:os';
import path from 'node:path';

import { createComposeDatabaseServer } from '@/clients/compose-database-server';
import { createGithubBackupStore } from '@/clients/github-backup-store';
import { runCommand } from '@/clients/run-command';
import type { Config } from '@/config';
import { createBackup } from '@/services/backup/create-backup';
import { saveHandbook } from '@/services/backup/save-handbook';
import { REPOSITORY_ROOT, RUNS_DIRECTORY } from '@/services/evals/eval-paths';
import { isBackupNeeded } from '@/utils/is-backup-needed';
import { readErrorReason } from '@/utils/read-error-reason';

// Outside the repository, so it cannot be committed.
const BACKUPS_DIRECTORY = path.join(homedir(), 'backups/handbook-search');

type BackupRunOptions = {
  config: Config;
  /** The folder of the handbook that was just read into the main database. */
  handbookFolder?: string | undefined;
};

type ChangeOptions = BackupRunOptions & {
  /** The database that the command worked with. */
  databaseUrl: string;
  hasChanges: boolean;
};

export const createBackupTools = (config: Config) => {
  return {
    store: createGithubBackupStore({ repository: config.BACKUP_REPOSITORY, runCommand }),
    databaseServer: createComposeDatabaseServer({ repositoryRoot: REPOSITORY_ROOT, runCommand }),
    backupsDirectory: BACKUPS_DIRECTORY
  };
};

export const runBackup = async ({ config, handbookFolder }: BackupRunOptions) => {
  const tools = createBackupTools(config);

  if (handbookFolder !== undefined) {
    const version = await saveHandbook({ folder: handbookFolder, backupsDirectory: BACKUPS_DIRECTORY, runCommand });

    console.log('Pages of the handbook saved:', version);
  }

  console.log('Backup: saving the databases, the eval runs and the handbook...');

  const date = new Date();
  const { name, directory } = await createBackup({ ...tools, runCommand, runsDirectory: RUNS_DIRECTORY, date });

  console.log('Backup', name, 'is in', config.BACKUP_REPOSITORY, 'and in', directory);
};

/**
 * A failed backup makes the command end with an error code, but it never throws: the work of the command is already saved,
 * and an error of its own must stay visible.
 */
export const backUpAfterChange = async ({ databaseUrl, hasChanges, ...options }: ChangeOptions) => {
  if (!isBackupNeeded({ databaseUrl, hasChanges })) {
    return;
  }

  try {
    await runBackup(options);
  } catch (error) {
    const reason = readErrorReason(error);

    console.error('BACKUP FAILED:', reason);
    console.error('The new data is saved in this project but has no copy. Fix the reason, then run: pnpm backup');
    // eslint-disable-next-line no-restricted-syntax -- the way of Node to set the exit code without stopping at once
    process.exitCode = 1;
  }
};
