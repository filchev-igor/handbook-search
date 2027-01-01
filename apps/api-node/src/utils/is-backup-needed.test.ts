import { describe, expect, it } from 'vitest';

import { isBackupNeeded } from './is-backup-needed';

const MAIN_URL = 'postgresql://user:password@127.0.0.1:5432/handbook';
const TEST_URL = 'postgresql://user:password@127.0.0.1:5432/handbook_test';

describe('isBackupNeeded', () => {
  it.each([
    { name: 'a change of the main database', databaseUrl: MAIN_URL, hasChanges: true, isNeeded: true },
    { name: 'a run without changes', databaseUrl: MAIN_URL, hasChanges: false, isNeeded: false },
    { name: 'a change of the test database', databaseUrl: TEST_URL, hasChanges: true, isNeeded: false }
  ])('after $name: $isNeeded', ({ databaseUrl, hasChanges, isNeeded }) => {
    expect(isBackupNeeded({ databaseUrl, hasChanges })).toBe(isNeeded);
  });
});
