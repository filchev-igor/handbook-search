// Used by tests only: the address of the separate test database.
const TEST_DATABASE_SUFFIX = '_test';

type TestEnvironment = Record<string, string | undefined>;

/**
 * Returns the test database URL, or undefined when it is not set on a local machine (the tests are then skipped).
 * Throws in the CI when it is missing, and always when the name does not end with `_test`:
 * these tests delete rows, so they must never reach the main database.
 */
export const findTestDatabaseUrl = (environment: TestEnvironment) => {
  const testDatabaseUrl = environment.TEST_DATABASE_URL;

  if (!testDatabaseUrl) {
    if (environment.CI) {
      throw new Error('TEST_DATABASE_URL is missing: database tests must run in the CI');
    }

    return undefined;
  }

  const databaseName = new URL(testDatabaseUrl).pathname;

  if (!databaseName.endsWith(TEST_DATABASE_SUFFIX)) {
    const message = `TEST_DATABASE_URL must name a database that ends with ${TEST_DATABASE_SUFFIX}`;

    throw new Error(message);
  }

  return testDatabaseUrl;
};
