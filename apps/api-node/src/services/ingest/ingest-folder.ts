import path from 'node:path';

import { type Database, deleteDocuments, readStoredHashes, saveDocument } from '@/db/document-store';
import { buildPageUrl } from '@/utils/build-page-url';
import { chunkPage } from '@/utils/chunk-page';
import { hashPage } from '@/utils/hash-page';
import { PageParseError, parsePage } from '@/utils/parse-page';

import { expandIncludes } from './expand-includes';
import { findHandbookRoot, type HandbookRoot, IngestError, resolveFolder } from './find-handbook-root';
import { listPagePaths } from './list-page-paths';
import { readTextFile } from './read-text-file';

export type PageOutcome = {
  sourcePath: string;
  status: 'added' | 'changed' | 'unchanged' | 'failed';
  chunkCount: number;
  // Why the page failed; empty for the other statuses.
  reason: string;
  // Includes that were too deep: the page is saved, but without their text.
  skippedIncludes: string[];
};

export type IngestReport = {
  outcomes: PageOutcome[];
  deletedPaths: string[];
};

type FolderOptions = {
  database: Database;
  folder: string;
  /** Without it, the size of the main database (CHUNK_SIZE_TOKENS). */
  chunkSizeTokens?: number | undefined;
};

type PageOptions = {
  database: Database;
  root: HandbookRoot;
  filePath: string;
  sourcePath: string;
  storedHash: string | undefined;
  chunkSizeTokens: number | undefined;
};

type PageFile = {
  root: HandbookRoot;
  filePath: string;
};

/** Paths are stored with `/` on every system, because they also become URLs. */
const buildSourcePath = ({ root, filePath }: PageFile) => {
  return path.relative(root.contentDirectory, filePath).split(path.sep).join('/');
};

const readPage = async ({ root, filePath }: PageFile) => {
  const fileContent = await readTextFile(filePath);
  const { title, body } = parsePage(fileContent);
  const { markdown, skippedIncludes } = await expandIncludes({
    markdown: body,
    assetsDirectory: root.assetsDirectory
  });

  return { page: { title, body: markdown }, skippedIncludes };
};

const savePage = async (options: PageOptions): Promise<PageOutcome> => {
  const { database, root, filePath, sourcePath, storedHash, chunkSizeTokens } = options;
  const { page, skippedIncludes } = await readPage({ root, filePath });
  const contentHash = hashPage({ page, chunkSizeTokens });
  const pageChunks = chunkPage({ page, chunkSizeTokens });
  const chunkCount = pageChunks.length;

  if (contentHash === storedHash) {
    return { sourcePath, status: 'unchanged', chunkCount, reason: '', skippedIncludes };
  }

  const url = buildPageUrl(sourcePath);

  await saveDocument({ database, document: { sourcePath, url, title: page.title, contentHash }, pageChunks });

  const status = storedHash === undefined ? 'added' : 'changed';

  return { sourcePath, status, chunkCount, reason: '', skippedIncludes };
};

/** A broken page is reported and the run goes on; any other error (the database, the disk) stops the run. */
const ingestPage = async (options: PageOptions): Promise<PageOutcome> => {
  try {
    return await savePage(options);
  } catch (error) {
    if (error instanceof PageParseError) {
      const { sourcePath } = options;

      return { sourcePath, status: 'failed', chunkCount: 0, reason: error.message, skippedIncludes: [] };
    }

    throw error;
  }
};

/**
 * Brings the stored pages of one handbook folder in line with the files. It can be repeated and stopped at any time:
 * unchanged pages are skipped, each page is saved in its own transaction, and pages without a file are deleted only
 * after the whole folder was read, and only inside that folder.
 */
export const ingestFolder = async ({ database, folder, chunkSizeTokens }: FolderOptions): Promise<IngestReport> => {
  const realFolder = await resolveFolder(folder);
  const root = await findHandbookRoot(realFolder);
  const folderPath = buildSourcePath({ root, filePath: realFolder });
  const pathPrefix = folderPath ? `${folderPath}/` : '';
  const storedHashes = await readStoredHashes({ database, pathPrefix });
  const outcomes: PageOutcome[] = [];

  for await (const filePath of listPagePaths(realFolder)) {
    const sourcePath = buildSourcePath({ root, filePath });
    const storedHash = storedHashes.get(sourcePath);
    const outcome = await ingestPage({ database, root, filePath, sourcePath, storedHash, chunkSizeTokens });

    outcomes.push(outcome);
  }

  // An empty folder is more likely a wrong path than a removed section: nothing is deleted.
  if (outcomes.length === 0) {
    throw new IngestError('The folder has no markdown files; nothing was changed');
  }

  // A page that failed still has a file, so its stored version stays.
  const filePaths = new Set(outcomes.map((outcome) => outcome.sourcePath));
  const deletedPaths = [...storedHashes.keys()].filter((sourcePath) => !filePaths.has(sourcePath));

  await deleteDocuments({ database, sourcePaths: deletedPaths });

  return { outcomes, deletedPaths };
};
