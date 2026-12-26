import { realpath, stat } from 'node:fs/promises';
import path from 'node:path';

import { isInsideDirectory } from '@/utils/is-inside-directory';

export type HandbookRoot = {
  // Paths of pages are stored relative to this folder.
  contentDirectory: string;
  // `{{% include "includes/..." %}}` is relative to this folder.
  assetsDirectory: string;
};

export class IngestError extends Error {
  override name = 'IngestError';
}

const isDirectory = async (targetPath: string) => {
  try {
    const stats = await stat(targetPath);

    return stats.isDirectory();
  } catch {
    return false;
  }
};

export const resolveFolder = async (folder: string) => {
  if (!(await isDirectory(folder))) {
    throw new IngestError('The folder does not exist');
  }

  return realpath(folder);
};

/** Walks up from a folder to the handbook repository: the first parent with both `content` and `assets`. */
export const findHandbookRoot = async (folder: string): Promise<HandbookRoot> => {
  const parentDirectory = path.dirname(folder);
  const contentDirectory = path.join(parentDirectory, 'content');
  const assetsDirectory = path.join(parentDirectory, 'assets');
  const isInsideContent = isInsideDirectory({ directory: contentDirectory, targetPath: folder });

  if (isInsideContent && (await isDirectory(assetsDirectory))) {
    return { contentDirectory, assetsDirectory };
  }

  if (parentDirectory === folder) {
    throw new IngestError('The folder is not inside the "content" folder of the handbook repository');
  }

  return findHandbookRoot(parentDirectory);
};
