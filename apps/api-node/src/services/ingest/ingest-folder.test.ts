import path from 'node:path';

import { asc, eq } from 'drizzle-orm';
import { afterAll, afterEach, beforeEach, describe, expect, it } from 'vitest';

import { createDatabaseConnection } from '@/db/client';
import { chunks, documents } from '@/db/schema';
import { findTestDatabaseUrl } from '@/db/test-database';

import { ingestFolder } from './ingest-folder';
import { createPage, createTestHandbook, readChunkTexts, readStoredPaths, type TestHandbook } from './test-handbook';

const SUPPORT_FOLDER = 'content/handbook/support';
const INDEX_FILE = 'content/handbook/support/_index.md';
const HOURS_FILE = 'content/handbook/support/hours.md';
// The same page as it is stored: without `content`.
const HOURS_PATH = 'handbook/support/hours.md';
// PostgreSQL refuses the null character in a text column, so the INSERT of the chunks fails after the upsert.
const REFUSED_TEXT = 'Broken \u0000 text';

const testDatabaseUrl = findTestDatabaseUrl(process.env);

describe.skipIf(!testDatabaseUrl)('ingestFolder', () => {
  const connectionUrl = testDatabaseUrl ?? '';
  const connection = createDatabaseConnection(connectionUrl);
  const { database } = connection;
  let handbook: TestHandbook;

  const ingest = (folder = SUPPORT_FOLDER) => {
    const folderPath = handbook.resolvePath(folder);

    return ingestFolder({ database, folder: folderPath });
  };

  const readStatuses = async () => {
    const { outcomes } = await ingest();

    return Object.fromEntries(outcomes.map((outcome) => [path.basename(outcome.sourcePath), outcome.status]));
  };

  beforeEach(() => {
    handbook = createTestHandbook();
    handbook.writeFile('assets/includes/shared.md', 'Shared text');
    handbook.writeFile(INDEX_FILE, createPage('Welcome'));
    handbook.writeFile(HOURS_FILE, createPage('Open all day'));
  });

  afterEach(async () => {
    handbook.remove();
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
    expect(await readChunkTexts({ database, sourcePath: HOURS_PATH })).toEqual(['Open all day']);
    expect(await readStoredPaths(database)).toHaveLength(2);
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
    handbook.writeFile(HOURS_FILE, createPage('Closed'));

    expect(await readStatuses()).toEqual({ '_index.md': 'unchanged', 'hours.md': 'changed' });
    expect(await readChunkTexts({ database, sourcePath: HOURS_PATH })).toEqual(['Closed']);
  });

  it('cuts by the given chunk size and builds the pages again when the size changes', async () => {
    // 50 tokens are 200 characters: only one paragraph of 139 fits.
    const paragraph = 'Open all day. '.repeat(10).trim();
    const pageText = [paragraph, paragraph].join('\n\n');

    handbook.writeFile(HOURS_FILE, createPage(pageText));
    await ingest();
    expect(await readChunkTexts({ database, sourcePath: HOURS_PATH })).toHaveLength(1);

    await ingestFolder({ database, folder: handbook.resolvePath(SUPPORT_FOLDER), chunkSizeTokens: 50 });
    expect(await readChunkTexts({ database, sourcePath: HOURS_PATH })).toEqual([paragraph, paragraph]);
  });

  it('sees a change in an included file', async () => {
    handbook.writeFile(HOURS_FILE, createPage('{{% include "includes/shared.md" %}}'));
    await ingest();

    expect(await readChunkTexts({ database, sourcePath: HOURS_PATH })).toEqual(['Shared text']);

    handbook.writeFile('assets/includes/shared.md', 'New shared text');

    expect(await readStatuses()).toEqual({ '_index.md': 'unchanged', 'hours.md': 'changed' });
    expect(await readChunkTexts({ database, sourcePath: HOURS_PATH })).toEqual(['New shared text']);
  });

  it('deletes a page whose file is gone, with its chunks', async () => {
    await ingest();
    handbook.removeFile(HOURS_FILE);

    const { deletedPaths } = await ingest();

    expect(deletedPaths).toEqual(['handbook/support/hours.md']);
    expect(await readStoredPaths(database)).toEqual(['handbook/support/_index.md']);
    expect(await database.$count(chunks)).toBe(1);
  });

  it('keeps the pages and chunks of the first section when a second section is loaded', async () => {
    await ingest();
    handbook.writeFile('content/handbook/security/_index.md', createPage('Security'));

    const { deletedPaths } = await ingest('content/handbook/security');

    expect(deletedPaths).toEqual([]);
    expect(await readStoredPaths(database)).toEqual([
      'handbook/security/_index.md',
      'handbook/support/_index.md',
      'handbook/support/hours.md'
    ]);
    expect(await readChunkTexts({ database, sourcePath: HOURS_PATH })).toEqual(['Open all day']);
  });

  it('names the page and the path of an include that is too deep, also for an unchanged page', async () => {
    handbook.writeFile('assets/includes/first.md', 'First {{% include "includes/second.md" %}}');
    handbook.writeFile('assets/includes/second.md', 'Second {{% include "includes/shared.md" %}}');
    handbook.writeFile(HOURS_FILE, createPage('{{% include "includes/first.md" %}}'));

    const firstReport = await ingest();
    const secondReport = await ingest();

    for (const { outcomes } of [firstReport, secondReport]) {
      expect(outcomes.filter((outcome) => outcome.skippedIncludes.length > 0)).toMatchObject([
        { sourcePath: 'handbook/support/hours.md', skippedIncludes: ['includes/shared.md'] }
      ]);
    }

    expect(await readChunkTexts({ database, sourcePath: HOURS_PATH })).toEqual(['First Second']);
  });

  it('never deletes pages of another folder, also when its name starts the same', async () => {
    handbook.writeFile('content/handbook/support-old/page.md', createPage('Old'));
    await ingest('content');
    handbook.removeFile(HOURS_FILE);
    await ingest();

    expect(await readStoredPaths(database)).toEqual(['handbook/support-old/page.md', 'handbook/support/_index.md']);
  });

  it('reports a broken page, keeps its stored version and saves the others', async () => {
    await ingest();
    handbook.writeFile(HOURS_FILE, 'no frontmatter');
    handbook.writeFile('content/handbook/support/new.md', createPage('New page'));

    expect(await readStatuses()).toEqual({ '_index.md': 'unchanged', 'hours.md': 'failed', 'new.md': 'added' });
    expect(await readChunkTexts({ database, sourcePath: HOURS_PATH })).toEqual(['Open all day']);
  });

  it('leaves the old version whole when the run stops in the middle of a page', async () => {
    await ingest();
    handbook.writeFile(HOURS_FILE, createPage(REFUSED_TEXT));

    await expect(ingest()).rejects.toThrow();
    expect(await readChunkTexts({ database, sourcePath: HOURS_PATH })).toEqual(['Open all day']);

    handbook.writeFile(HOURS_FILE, createPage('Open all day'));

    // The hash was rolled back too, so the page counts as unchanged.
    expect(await readStatuses()).toEqual({ '_index.md': 'unchanged', 'hours.md': 'unchanged' });
  });

  it('stores a page without text of its own, so it is not read as new every time', async () => {
    handbook.writeFile(HOURS_FILE, createPage(''));
    await ingest();

    expect(await readChunkTexts({ database, sourcePath: HOURS_PATH })).toEqual([]);
    expect(await readStatuses()).toEqual({ '_index.md': 'unchanged', 'hours.md': 'unchanged' });
  });

  it('changes nothing for an empty folder, a missing one or one outside the handbook', async () => {
    await ingest();
    handbook.removeFile(HOURS_FILE);
    handbook.removeFile(INDEX_FILE);

    await expect(ingest()).rejects.toThrow(/no markdown files/);
    await expect(ingest('content/handbook/missing')).rejects.toThrow(/does not exist/);
    await expect(ingest('assets/includes')).rejects.toThrow(/not inside the "content" folder/);
    expect(await readStoredPaths(database)).toHaveLength(2);
  });
});
