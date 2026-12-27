export const TEST_DATABASE_SUFFIX = '_test';

/** Whether the name of the database ends with `_test`: only there may tests delete rows and fake providers write. */
export const isTestDatabaseUrl = (databaseUrl: string) => {
  return new URL(databaseUrl).pathname.endsWith(TEST_DATABASE_SUFFIX);
};
