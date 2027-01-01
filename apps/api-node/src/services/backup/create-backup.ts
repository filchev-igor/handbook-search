import { existsSync } from 'node:fs';
import { copyFile, mkdir, readdir, rename, rm } from 'node:fs/promises';
import path from 'node:path';

import type { RunCommand } from '@/clients/run-command';
import type { BackupStore, DatabaseServer } from '@/types/backup';
import { buildBackupName, selectOldBackups } from '@/utils/backup-names';

import { writeChecksums } from './checksums';
import { HANDBOOK_ARCHIVE, HANDBOOK_VERSION_FILE } from './save-handbook';

const RUNS_ARCHIVE = 'evals-runs.tar.gz';

export type BackupOptions = {
  store: BackupStore;
  databaseServer: DatabaseServer;
  runCommand: RunCommand;
  backupsDirectory: string;
  /** `evals/runs`: the paid answers and verdicts. */
  runsDirectory: string;
  date: Date;
};

type CollectOptions = BackupOptions & {
  targetDirectory: string;
};

const collectFiles = async (options: CollectOptions) => {
  const { databaseServer, runCommand, backupsDirectory, runsDirectory, targetDirectory } = options;
  const handbookPath = path.join(backupsDirectory, HANDBOOK_ARCHIVE);

  if (!existsSync(handbookPath)) {
    throw new Error('The pages of the handbook are not saved yet. Run once: pnpm backup --handbook <folder of ingest>');
  }

  await mkdir(targetDirectory, { recursive: true });
  await copyFile(handbookPath, path.join(targetDirectory, HANDBOOK_ARCHIVE));
  await runCommand({
    program: 'tar',
    commandArguments: ['-xzf', handbookPath, '-C', targetDirectory, HANDBOOK_VERSION_FILE]
  });

  if (existsSync(runsDirectory)) {
    const runsArchivePath = path.join(targetDirectory, RUNS_ARCHIVE);
    const sources = ['-C', path.dirname(runsDirectory), path.basename(runsDirectory)];

    await runCommand({ program: 'tar', commandArguments: ['-czf', runsArchivePath, ...sources] });
  }

  const databaseNames = await databaseServer.listDatabaseNames();

  if (databaseNames.length === 0) {
    throw new Error('There is no database to save');
  }

  for (const databaseName of databaseNames) {
    const dumpName = `${databaseName}.dump`;
    const filePath = path.join(targetDirectory, dumpName);

    await databaseServer.dumpDatabase({ databaseName, filePath });
  }
};

const deleteOldBackups = async ({ store, backupsDirectory }: BackupOptions) => {
  const storedNames = await store.listBackupNames();

  for (const name of selectOldBackups(storedNames)) {
    await store.deleteBackup(name);
  }

  const localNames = await readdir(backupsDirectory);

  for (const name of selectOldBackups(localNames)) {
    const oldDirectory = path.join(backupsDirectory, name);

    await rm(oldDirectory, { recursive: true });
  }
};

/**
 * Saves everything that costs money or cannot be made again, here and in the store, then deletes the old backups.
 * Any failure stops it before the deletion, and the folder keeps its name `unfinished-...`, which is never counted as a
 * backup.
 */
export const createBackup = async (options: BackupOptions) => {
  const { store, backupsDirectory, date } = options;
  const name = buildBackupName(date);
  const unfinishedName = `unfinished-${name}`;
  const unfinishedDirectory = path.join(backupsDirectory, unfinishedName);
  const finishedDirectory = path.join(backupsDirectory, name);

  await collectFiles({ ...options, targetDirectory: unfinishedDirectory });

  const files = await writeChecksums(unfinishedDirectory);

  await store.publishBackup({ name, files });
  await rename(unfinishedDirectory, finishedDirectory);
  await deleteOldBackups(options);

  return { name, directory: finishedDirectory };
};
