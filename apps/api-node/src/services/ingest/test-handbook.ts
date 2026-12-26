// Used by tests only: a small handbook in a temporary folder, and what the database holds after an ingest.
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

import { asc, eq } from 'drizzle-orm';

import type { Database } from '@/db/document-store';
import { chunks, documents } from '@/db/schema';

type ChunkQuery = {
  database: Database;
  sourcePath: string;
};

export type TestHandbook = ReturnType<typeof createTestHandbook>;

export const createPage = (text: string) => {
  return `---\ntitle: Page\n---\n\n${text}\n`;
};

/** Paths are relative to the root of the handbook repository, for example `content/handbook/support/_index.md`. */
export const createTestHandbook = () => {
  const directoryPrefix = path.join(tmpdir(), 'handbook-');
  const rootDirectory = mkdtempSync(directoryPrefix);

  const resolvePath = (relativePath: string) => {
    return path.join(rootDirectory, relativePath);
  };

  const writeFile = (relativePath: string, content: string) => {
    const filePath = resolvePath(relativePath);
    const directory = path.dirname(filePath);

    mkdirSync(directory, { recursive: true });
    writeFileSync(filePath, content);
  };

  const removeFile = (relativePath: string) => {
    const filePath = resolvePath(relativePath);

    rmSync(filePath);
  };

  const remove = () => {
    rmSync(rootDirectory, { recursive: true });
  };

  return { resolvePath, writeFile, removeFile, remove };
};

export const readStoredPaths = async (database: Database) => {
  const rows = await database.select().from(documents);

  // Sorted here: the order of ORDER BY depends on the language settings of the database.
  return rows.map((row) => row.sourcePath).toSorted();
};

export const readChunkTexts = async ({ database, sourcePath }: ChunkQuery) => {
  const rows = await database
    .select({ content: chunks.content })
    .from(chunks)
    .innerJoin(documents, eq(chunks.documentId, documents.id))
    .where(eq(documents.sourcePath, sourcePath))
    .orderBy(asc(chunks.position));

  return rows.map((row) => row.content);
};
