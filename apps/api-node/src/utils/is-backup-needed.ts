import { isTestDatabaseUrl } from './is-test-database-url';

type BackupNeed = {
  databaseUrl: string;
  hasChanges: boolean;
};

/** After a run that changed nothing, or one on the database of the tests, there is nothing to save. */
export const isBackupNeeded = ({ databaseUrl, hasChanges }: BackupNeed) => {
  return hasChanges && !isTestDatabaseUrl(databaseUrl);
};
