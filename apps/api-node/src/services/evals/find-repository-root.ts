import { existsSync } from 'node:fs';
import path from 'node:path';

// pnpm needs this file in the root of the workspace, so there is exactly one and it does not move with our code.
const WORKSPACE_FILE = 'pnpm-workspace.yaml';

/** Walks up from a folder to the root of the repository: the first folder with `pnpm-workspace.yaml`. */
export const findRepositoryRoot = (directory: string): string => {
  const workspacePath = path.join(directory, WORKSPACE_FILE);

  if (existsSync(workspacePath)) {
    return directory;
  }

  const parentDirectory = path.dirname(directory);

  if (parentDirectory === directory) {
    const message = `${WORKSPACE_FILE} was not found in any parent folder`;

    throw new Error(message);
  }

  return findRepositoryRoot(parentDirectory);
};
