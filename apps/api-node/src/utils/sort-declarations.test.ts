import { describe, expect, it } from 'vitest';

import { sortDeclarations } from './sort-declarations';

const HEADER = 'import { pgTable } from "drizzle-orm/pg-core"';
const DOCUMENTS = 'export const documents = pgTable("documents", {\n\tid: bigint(),\n\n\ttitle: text(),\n});';
const CHUNKS = 'export const chunks = pgTable("chunks", {\n\tid: bigint(),\n});';

const createFile = (blocks: string[]) => {
  return `${blocks.join('\n\n')}\n`;
};

describe('sortDeclarations', () => {
  it('gives the same file for any order of the tables', () => {
    const expectedFile = createFile([HEADER, CHUNKS, DOCUMENTS]);
    const documentsFirst = createFile([HEADER, DOCUMENTS, CHUNKS]);
    const chunksFirst = createFile([HEADER, CHUNKS, DOCUMENTS]);

    expect(sortDeclarations(documentsFirst)).toBe(expectedFile);
    expect(sortDeclarations(chunksFirst)).toBe(expectedFile);
  });

  it('keeps a file without declarations', () => {
    expect(sortDeclarations('// nothing here\n')).toBe('// nothing here\n');
  });
});
