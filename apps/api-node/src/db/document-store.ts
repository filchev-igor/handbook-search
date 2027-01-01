import { eq, inArray, sql } from 'drizzle-orm';

import type { Chunk } from '@/utils/chunk-page';

import type { DatabaseConnection } from './client';
import { answerCache, chunks, documents } from './schema';

export type Database = DatabaseConnection['database'];

export type DocumentFields = {
  sourcePath: string;
  url: string;
  title: string;
  contentHash: string;
};

// Drizzle does not export this type under a short name: it is what `database.transaction` gives to its callback.
export type Transaction = Parameters<Parameters<Database['transaction']>[0]>[0];

type UpsertOptions = {
  transaction: Transaction;
  document: DocumentFields;
};

type ReplaceOptions = {
  transaction: Transaction;
  documentId: number;
  pageChunks: Chunk[];
};

type HashQuery = {
  database: Database;
  pathPrefix: string;
};

type SaveOptions = {
  database: Database;
  document: DocumentFields;
  pageChunks: Chunk[];
};

type DeleteOptions = {
  database: Database;
  sourcePaths: string[];
};

/** The stored pages of one folder: path → content hash. */
export const readStoredHashes = async ({ database, pathPrefix }: HashQuery) => {
  // starts_with, not LIKE: `_` in a path such as `_index.md` is a wildcard for LIKE.
  const rows = await database
    .select({ sourcePath: documents.sourcePath, contentHash: documents.contentHash })
    .from(documents)
    .where(sql`starts_with(${documents.sourcePath}, ${pathPrefix})`);

  return new Map(rows.map((row) => [row.sourcePath, row.contentHash]));
};

const upsertDocument = async ({ transaction, document }: UpsertOptions) => {
  const { url, title, contentHash } = document;
  const [savedDocument] = await transaction
    .insert(documents)
    .values(document)
    .onConflictDoUpdate({
      target: documents.sourcePath,
      set: { url, title, contentHash, updatedAt: sql`now()` }
    })
    .returning({ id: documents.id });

  if (!savedDocument) {
    throw new Error('The upsert of a document returned no row');
  }

  return savedDocument.id;
};

const replaceChunks = async ({ transaction, documentId, pageChunks }: ReplaceOptions) => {
  await transaction.delete(chunks).where(eq(chunks.documentId, documentId));

  // An INSERT without rows is not valid SQL; a page without text of its own has no chunks.
  if (pageChunks.length > 0) {
    const chunkRows = pageChunks.map((chunk) => ({ documentId, ...chunk }));

    await transaction.insert(chunks).values(chunkRows);
  }
};

/**
 * Writes a page with its chunks in one transaction: other readers see the old page or the new one, never a mix.
 * The cached answers were written from the old pages, so they go in the same transaction: a run that stops in the middle
 * leaves none of them behind.
 */
export const saveDocument = async ({ database, document, pageChunks }: SaveOptions) => {
  const writePage = async (transaction: Transaction) => {
    const documentId = await upsertDocument({ transaction, document });

    await replaceChunks({ transaction, documentId, pageChunks });
    await transaction.delete(answerCache);
  };

  await database.transaction(writePage);
};

/** Deletes pages and the cached answers; the chunks go with their pages (ON DELETE CASCADE). */
export const deleteDocuments = async ({ database, sourcePaths }: DeleteOptions) => {
  if (sourcePaths.length === 0) {
    return;
  }

  const deletePages = async (transaction: Transaction) => {
    await transaction.delete(documents).where(inArray(documents.sourcePath, sourcePaths));
    await transaction.delete(answerCache);
  };

  await database.transaction(deletePages);
};
