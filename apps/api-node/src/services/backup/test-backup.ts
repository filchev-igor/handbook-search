// Fakes for the tests of the backup: no Docker and no GitHub, only files in a temporary folder.
import { copyFile, cp, mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';

import type { BackupStore, DatabaseServer, PublishOptions } from '@/types/backup';

type StoreState = {
  storeDirectory: string;
  names?: string[];
  publishError?: Error;
};

/** Keeps the published files in a folder; `names` are backups that were there before. */
export const createFakeStore = ({ storeDirectory, names = [], publishError }: StoreState) => {
  const storedNames = [...names];
  const deletedNames: string[] = [];

  const publishBackup = async ({ name, files }: PublishOptions) => {
    if (publishError) {
      throw publishError;
    }

    await mkdir(path.join(storeDirectory, name), { recursive: true });

    for (const file of files) {
      await copyFile(file.filePath, path.join(storeDirectory, name, file.name));
    }

    storedNames.push(name);
  };

  const store: BackupStore = {
    publishBackup,
    listBackupNames: () => Promise.resolve(storedNames),
    deleteBackup: (name) => {
      deletedNames.push(name);

      return Promise.resolve();
    },
    downloadBackup: ({ name, directory }) => cp(path.join(storeDirectory, name), directory, { recursive: true })
  };

  return { store, deletedNames };
};

type ServerState = {
  tableCount?: number | null;
};

export const createFakeDatabaseServer = ({ tableCount = null }: ServerState = {}) => {
  const calls: string[] = [];

  const recordCall = (call: string) => {
    calls.push(call);

    return Promise.resolve();
  };

  const databaseServer: DatabaseServer = {
    listDatabaseNames: () => Promise.resolve(['handbook']),
    dumpDatabase: ({ databaseName, filePath }) => writeFile(filePath, databaseName),
    countTables: () => Promise.resolve(tableCount),
    createDatabase: () => recordCall('create'),
    restoreDatabase: () => recordCall('restore'),
    migrateDatabase: () => recordCall('migrate'),
    countRows: () => Promise.resolve({ documents: 1, chunks: 2, vectors: 2 })
  };

  return { databaseServer, calls };
};
