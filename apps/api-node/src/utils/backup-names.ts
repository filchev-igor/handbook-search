/** How many of the newest backups stay, on this computer and in the store. */
export const KEPT_BACKUP_COUNT = 10;

const BACKUP_NAME_PATTERN = /^backup-\d{4}-\d{2}-\d{2}-\d{6}$/;

/** In UTC: `backup-2027-01-01-153000`. Sorted as text, the names are also sorted by time. */
export const buildBackupName = (date: Date) => {
  const [day = '', time = ''] = date.toISOString().split('T');
  const digits = time.slice(0, 'HH:MM:SS'.length).replaceAll(':', '');

  return `backup-${day}-${digits}`;
};

export const isBackupName = (name: string) => {
  return BACKUP_NAME_PATTERN.test(name);
};

/** From the oldest to the newest, without anything that is not a backup. */
export const sortBackupNames = (names: string[]) => {
  return names.filter(isBackupName).sort();
};

/** What may be deleted: all but the newest ones. Any other name is never in the list. */
export const selectOldBackups = (names: string[]) => {
  return sortBackupNames(names).slice(0, -KEPT_BACKUP_COUNT);
};
