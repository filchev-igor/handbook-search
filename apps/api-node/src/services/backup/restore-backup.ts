import { mkdir } from 'node:fs/promises';
import path from 'node:path';

import type { BackupStore, DatabaseServer } from '@/types/backup';
import { isBackupName, sortBackupNames } from '@/utils/backup-names';

import { verifyChecksums } from './checksums';

type RestoreOptions = {
  store: BackupStore;
  databaseServer: DatabaseServer;
  backupsDirectory: string;
  databaseName: string;
  /** Without it, the newest one. */
  backupName: string | undefined;
};

const chooseBackup = async ({ store, backupName }: RestoreOptions) => {
  const storedNames = await store.listBackupNames();
  const name = backupName ?? sortBackupNames(storedNames).at(-1);

  if (name === undefined || !isBackupName(name) || !storedNames.includes(name)) {
    const message = `There is no backup ${name ?? ''} in the store`;

    throw new Error(message);
  }

  return name;
};

/** Downloads a backup, checks it and restores one database, which must be missing or empty. */
export const restoreBackup = async (options: RestoreOptions) => {
  const { store, databaseServer, backupsDirectory, databaseName } = options;
  const tableCount = await databaseServer.countTables(databaseName);

  if (tableCount !== null && tableCount > 0) {
    const message = `The database ${databaseName} already has tables, so nothing was changed`;

    throw new Error(message);
  }

  const name = await chooseBackup(options);
  const directory = path.join(backupsDirectory, 'downloads', name);
  const dumpName = `${databaseName}.dump`;

  await mkdir(directory, { recursive: true });
  await store.downloadBackup({ name, directory });

  const checkedNames = await verifyChecksums(directory);

  if (!checkedNames.includes(dumpName)) {
    const message = `${name} has no ${dumpName}`;

    throw new Error(message);
  }

  if (tableCount === null) {
    await databaseServer.createDatabase(databaseName);
  }

  const filePath = path.join(directory, dumpName);

  await databaseServer.restoreDatabase({ databaseName, filePath });
  await databaseServer.migrateDatabase(databaseName);

  const rowCounts = await databaseServer.countRows(databaseName);

  return { name, directory, rowCounts };
};
