export type BackupFile = {
  name: string;
  filePath: string;
  /** 64 hex characters. */
  sha256: string;
};

export type PublishOptions = {
  name: string;
  files: BackupFile[];
};

export type DownloadOptions = {
  name: string;
  directory: string;
};

/** Where the copies outside this computer live. */
export type BackupStore = {
  /** Resolves only when every file is there with the same SHA-256 and the backup is visible. */
  publishBackup: (options: PublishOptions) => Promise<void>;
  /** Only published backups; the store may hold other things too. */
  listBackupNames: () => Promise<string[]>;
  deleteBackup: (name: string) => Promise<void>;
  downloadBackup: (options: DownloadOptions) => Promise<void>;
};

export type DumpOptions = {
  databaseName: string;
  filePath: string;
};

export type RowCounts = {
  documents: number;
  chunks: number;
  vectors: number;
};

export type DatabaseServer = {
  /** The databases of this project without the one of the tests. */
  listDatabaseNames: () => Promise<string[]>;
  dumpDatabase: (options: DumpOptions) => Promise<void>;
  /** Null when there is no such database. */
  countTables: (databaseName: string) => Promise<number | null>;
  createDatabase: (databaseName: string) => Promise<void>;
  /** All or nothing: a failed restore leaves the database empty. */
  restoreDatabase: (options: DumpOptions) => Promise<void>;
  /** Flyway: the migrations newer than the backup and the rights of handbook_reader. */
  migrateDatabase: (databaseName: string) => Promise<void>;
  countRows: (databaseName: string) => Promise<RowCounts>;
};
