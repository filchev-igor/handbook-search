import { describe, expect, it } from 'vitest';

import { findTestDatabaseUrl } from './test-database';

describe('findTestDatabaseUrl', () => {
  it('returns the URL of a database that ends with _test', () => {
    const testDatabaseUrl = 'postgresql://user:password@127.0.0.1:5432/handbook_test';

    expect(findTestDatabaseUrl({ TEST_DATABASE_URL: testDatabaseUrl })).toBe(testDatabaseUrl);
  });

  it('refuses the main database without printing its URL', () => {
    const environment = { TEST_DATABASE_URL: 'postgresql://user:secret-password@127.0.0.1:5432/handbook' };

    expect(() => findTestDatabaseUrl(environment)).toThrow(/^TEST_DATABASE_URL must name a database/);
  });

  it('returns undefined when the setting is missing locally', () => {
    expect(findTestDatabaseUrl({ TEST_DATABASE_URL: '' })).toBeUndefined();
  });

  it('throws when the setting is missing in the CI', () => {
    expect(() => findTestDatabaseUrl({ CI: 'true' })).toThrow(/TEST_DATABASE_URL is missing/);
  });
});
