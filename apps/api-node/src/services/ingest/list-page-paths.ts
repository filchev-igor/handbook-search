import { readdir } from 'node:fs/promises';
import path from 'node:path';

/**
 * Yields the markdown files of a folder and its subfolders one by one, so only one page is in memory at a time.
 * Symbolic links are skipped: they could lead out of the handbook.
 */
export const listPagePaths = async function* (directory: string): AsyncGenerator<string> {
  const entries = await readdir(directory, { withFileTypes: true });

  for (const entry of entries) {
    const entryPath = path.join(directory, entry.name);

    if (entry.isDirectory()) {
      yield* listPagePaths(entryPath);
    } else if (entry.isFile() && entry.name.endsWith('.md')) {
      yield entryPath;
    }
  }
};
