import { mkdir, mkdtemp, realpath, rename, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';

import type { RunCommand } from '@/clients/run-command';
import { findHandbookRoot } from '@/services/ingest/find-handbook-root';

export const HANDBOOK_ARCHIVE = 'handbook.tar.gz';
/** Inside the archive and next to it in a backup: which version of the handbook this is. */
export const HANDBOOK_VERSION_FILE = 'handbook-version.json';

type SaveOptions = {
  /** The folder given to `ingest`. */
  folder: string;
  backupsDirectory: string;
  runCommand: RunCommand;
};

/**
 * Packs the pages that were read and the texts they include, with the commit of the handbook.
 * At the ingest and not at the backup: later the folder may already have newer pages than the database.
 */
export const saveHandbook = async ({ folder, backupsDirectory, runCommand }: SaveOptions) => {
  const realFolder = await realpath(folder);
  const { contentDirectory, assetsDirectory } = await findHandbookRoot(realFolder);
  const handbookDirectory = path.dirname(contentDirectory);
  const pagesPath = path.relative(handbookDirectory, realFolder);
  const includesPath = path.relative(handbookDirectory, path.join(assetsDirectory, 'includes'));
  const packedPaths = [pagesPath, includesPath];

  const runGit = async (commandArguments: string[]) => {
    const output = await runCommand({ program: 'git', commandArguments, directory: handbookDirectory });

    return output.trim();
  };

  const commit = await runGit(['rev-parse', 'HEAD']);
  const localChanges = await runGit(['status', '--porcelain', '--', ...packedPaths]);
  const version = { commit, folder: pagesPath, hasLocalChanges: localChanges !== '' };
  const versionJson = `${JSON.stringify(version, null, 2)}\n`;

  await mkdir(backupsDirectory, { recursive: true });

  // In the same folder as the result, so the rename below is one step: the old archive stays until the new one is whole.
  const temporaryDirectory = await mkdtemp(path.join(backupsDirectory, 'handbook-'));
  const versionPath = path.join(temporaryDirectory, HANDBOOK_VERSION_FILE);
  const temporaryArchive = path.join(temporaryDirectory, HANDBOOK_ARCHIVE);
  const sources = ['-C', temporaryDirectory, HANDBOOK_VERSION_FILE, '-C', handbookDirectory, ...packedPaths];

  try {
    await writeFile(versionPath, versionJson);
    await runCommand({ program: 'tar', commandArguments: ['-czf', temporaryArchive, ...sources] });
    await rename(temporaryArchive, path.join(backupsDirectory, HANDBOOK_ARCHIVE));
  } finally {
    await rm(temporaryDirectory, { recursive: true });
  }

  return version;
};
