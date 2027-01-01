import { existsSync } from 'node:fs';
import { readdir, stat } from 'node:fs/promises';
import path from 'node:path';

/** The bytes of the files right in a folder; 0 when it does not exist. */
export const measureDirectory = async (directory: string) => {
  if (!existsSync(directory)) {
    return 0;
  }

  const names = await readdir(directory);
  const allStats = await Promise.all(names.map((name) => stat(path.join(directory, name))));

  return allStats.reduce((total, fileStats) => total + fileStats.size, 0);
};
