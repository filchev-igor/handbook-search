import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

import { asc, eq } from 'drizzle-orm';
import { afterAll, afterEach, beforeEach, describe, expect, it } from 'vitest';

import { createDatabaseConnection } from '@/db/client';
import { chunks, documents } from '@/db/schema';
import { findTestDatabaseUrl } from '@/db/test-database';

import { ingestFolder } from './ingest-folder';

const SUPPORT_FOLDER = 'content/handbook/support';
const INDEX_FILE = 'content/handbook/support/_index.md';
const HOURS_FILE = 'content/handbook/support/hours.md';
// PostgreSQL refuses the null character in a text column, so the INSERT of the chunks fails after the upsert.
const REFUSED_TEXT = 'Broken \u0000 text';

const testDatabaseUrl = findTestDatabaseUrl(process.env);

const createPage = (text: string) => {
  return `---\ntitle: Page\n---\n\n${text}\n`;
};

describe.skipIf(!testDatabaseUrl)('ingestFolder', () => {
  const connectionUrl = testDatabaseUrl ?? '';
  const connection = createDatabaseConnection(connectionUrl);
  const { database } = connection;
  let handbookDirectory = '';

  const writeHandbookFile = (relativePath: string, content: string) => {
    const filePath = path.join(handbookDirectory, relativePath);
    const directory = path.dirname(filePath);

    mkdirSync(directory, { recursive: true });
    writeFileSync(filePath, content);
  };

  const removeHandbookFile = (relativePath: string) => {
    const filePath = path.join(handbookDirectory, relativePath);

    rmSync(filePath);
  };

  const ingest = (folder = SUPPORT_FOLDER) => {
    const folderPath = path.join(handbookDirectory, folder);

    return ingestFolder({ database, folder: folderPath });
  };

  const readStatuses = async () => {
    const { outcomes } = await ingest();

    return Object.fromEntries(outcomes.map((outcome) => [path.basename(outcome.sourcePath), outcome.status]));
  };

  const readStoredPaths = async () => {
    const rows = await database.select().from(documents);

    // Sorted here: the order of ORDER BY depends on the language settings of the database.
    return rows.map((row) => row.sourcePath).toSorted();
  };

  const readChunkTexts = async (sourcePath: string) => {
    const rows = await database
      .select({ content: chunks.content })
      .from(chunks)
      .innerJoin(documents, eq(chunks.documentId, documents.id))
      .where(eq(documents.sourcePath, sourcePath))
      .orderBy(asc(chunks.position));

    return rows.map((row) => row.content);
  };

  beforeEach(() => {
    const directoryPrefix = path.join(tmpdir(), 'handbook-');

    handbookDirectory = mkdtempSync(directoryPrefix);
    writeHandbookFile('assets/includes/shared.md', 'Shared text');
    writeHandbookFile(INDEX_FILE, createPage('Welcome'));
    writeHandbookFile(HOURS_FILE, createPage('Open all day'));
  });

  afterEach(async () => {
    rmSync(handbookDirectory, { recursive: true });
    await database.delete(documents);
  });

  afterAll(async () => {
    await connection.close();
  });

  it('stores each page with its URL and chunks', async () => {
    await ingest();

    const [document] = await database
      .select()
      .from(documents)
      .where(eq(documents.sourcePath, 'handbook/support/hours.md'));

    expect(document).toMatchObject({ title: 'Page', url: 'https://handbook.gitlab.com/handbook/support/hours/' });
    expect(await readChunkTexts('handbook/support/hours.md')).toEqual(['Open all day']);
    expect(await readStoredPaths()).toHaveLength(2);
  });

  it('skips unchanged pages on the second run', async () => {
    await ingest();
    const rowsBefore = await database.select().from(chunks).orderBy(asc(chunks.id));

    expect(await readStatuses()).toEqual({ '_index.md': 'unchanged', 'hours.md': 'unchanged' });
    // The same ids: the rows were not deleted and written again.
    expect(await database.select().from(chunks).orderBy(asc(chunks.id))).toEqual(rowsBefore);
  });

  it('replaces the chunks of a changed page only', async () => {
    await ingest();
    writeHandbookFile(HOURS_FILE, createPage('Closed'));

    expect(await readStatuses()).toEqual({ '_index.md': 'unchanged', 'hours.md': 'changed' });
    expect(await readChunkTexts('handbook/support/hours.md')).toEqual(['Closed']);
  });

  it('sees a change in an included file', async () => {
    writeHandbookFile(HOURS_FILE, createPage('{{% include "includes/shared.md" %}}'));
    await ingest();

    expect(await readChunkTexts('handbook/support/hours.md')).toEqual(['Shared text']);

    writeHandbookFile('assets/includes/shared.md', 'New shared text');

    expect(await readStatuses()).toEqual({ '_index.md': 'unchanged', 'hours.md': 'changed' });
    expect(await readChunkTexts('handbook/support/hours.md')).toEqual(['New shared text']);
  });

  it('deletes a page whose file is gone, with its chunks', async () => {
    await ingest();
    removeHandbookFile(HOURS_FILE);

    const { deletedPaths } = await ingest();

    expect(deletedPaths).toEqual(['handbook/support/hours.md']);
    expect(await readStoredPaths()).toEqual(['handbook/support/_index.md']);
    expect(await database.$count(chunks)).toBe(1);
  });

  it('keeps the pages and chunks of the first section when a second section is loaded', async () => {
    await ingest();
    writeHandbookFile('content/handbook/security/_index.md', createPage('Security'));

    const { deletedPaths } = await ingest('content/handbook/security');

    expect(deletedPaths).toEqual([]);
    expect(await readStoredPaths()).toEqual([
      'handbook/security/_index.md',
      'handbook/support/_index.md',
      'handbook/support/hours.md'
    ]);
    expect(await readChunkTexts('handbook/support/hours.md')).toEqual(['Open all day']);
  });

  it('names the page and the path of an include that is too deep, also for an unchanged page', async () => {
    writeHandbookFile('assets/includes/first.md', 'First {{% include "includes/second.md" %}}');
    writeHandbookFile('assets/includes/second.md', 'Second {{% include "includes/shared.md" %}}');
    writeHandbookFile(HOURS_FILE, createPage('{{% include "includes/first.md" %}}'));

    const firstReport = await ingest();
    const secondReport = await ingest();

    for (const { outcomes } of [firstReport, secondReport]) {
      expect(outcomes.filter((outcome) => outcome.skippedIncludes.length > 0)).toMatchObject([
        { sourcePath: 'handbook/support/hours.md', skippedIncludes: ['includes/shared.md'] }
      ]);
    }

    expect(await readChunkTexts('handbook/support/hours.md')).toEqual(['First Second']);
  });

  it('never deletes pages of another folder, also when its name starts the same', async () => {
    writeHandbookFile('content/handbook/support-old/page.md', createPage('Old'));
    await ingest('content');
    removeHandbookFile(HOURS_FILE);
    await ingest();

    expect(await readStoredPaths()).toEqual(['handbook/support-old/page.md', 'handbook/support/_index.md']);
  });

  it('reports a broken page, keeps its stored version and saves the others', async () => {
    await ingest();
    writeHandbookFile(HOURS_FILE, 'no frontmatter');
    writeHandbookFile('content/handbook/support/new.md', createPage('New page'));

    expect(await readStatuses()).toEqual({ '_index.md': 'unchanged', 'hours.md': 'failed', 'new.md': 'added' });
    expect(await readChunkTexts('handbook/support/hours.md')).toEqual(['Open all day']);
  });

  it('leaves the old version whole when the run stops in the middle of a page', async () => {
    await ingest();
    writeHandbookFile(HOURS_FILE, createPage(REFUSED_TEXT));

    await expect(ingest()).rejects.toThrow();
    expect(await readChunkTexts('handbook/support/hours.md')).toEqual(['Open all day']);

    writeHandbookFile(HOURS_FILE, createPage('Open all day'));

    // The hash was rolled back too, so the page counts as unchanged.
    expect(await readStatuses()).toEqual({ '_index.md': 'unchanged', 'hours.md': 'unchanged' });
  });

  it('stores a page without text of its own, so it is not read as new every time', async () => {
    writeHandbookFile(HOURS_FILE, createPage(''));
    await ingest();

    expect(await readChunkTexts('handbook/support/hours.md')).toEqual([]);
    expect(await readStatuses()).toEqual({ '_index.md': 'unchanged', 'hours.md': 'unchanged' });
  });

  it('changes nothing for an empty folder, a missing one or one outside the handbook', async () => {
    await ingest();
    removeHandbookFile(HOURS_FILE);
    removeHandbookFile(INDEX_FILE);

    await expect(ingest()).rejects.toThrow(/no markdown files/);
    await expect(ingest('content/handbook/missing')).rejects.toThrow(/does not exist/);
    await expect(ingest('assets/includes')).rejects.toThrow(/not inside the "content" folder/);
    expect(await readStoredPaths()).toHaveLength(2);
  });
});
