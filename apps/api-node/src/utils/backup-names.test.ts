import { describe, expect, it } from 'vitest';

import { buildBackupName, KEPT_BACKUP_COUNT, selectOldBackups, sortBackupNames } from './backup-names';

const createNames = (count: number) => {
  return Array.from({ length: count }, (_, i) => `backup-2027-01-${String(i).padStart(2, '0')}-120000`);
};

describe('backup names', () => {
  it('has the date and the time in UTC', () => {
    const date = new Date('2027-01-01T05:07:09.123Z');

    expect(buildBackupName(date)).toBe('backup-2027-01-01-050709');
  });

  it('selects nothing while there are not more than the kept ones', () => {
    expect(selectOldBackups([])).toEqual([]);
    expect(selectOldBackups(createNames(KEPT_BACKUP_COUNT))).toEqual([]);
  });

  it('selects the oldest ones, in any order of the list', () => {
    const count = KEPT_BACKUP_COUNT + 2;
    const names = createNames(count).reverse();

    expect(selectOldBackups(names)).toEqual(['backup-2027-01-00-120000', 'backup-2027-01-01-120000']);
  });

  it('neither selects nor counts anything with another name', () => {
    const otherNames = ['2026-12-28', 'v1.0.0', 'unfinished-backup-2020-01-01-120000', 'backup-old', 'downloads'];
    const names = [...otherNames, ...createNames(KEPT_BACKUP_COUNT)];

    expect(selectOldBackups(names)).toEqual([]);
    expect(sortBackupNames(names)).toEqual(createNames(KEPT_BACKUP_COUNT));
  });
});
