import { mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { type CommandOptions, runCommand } from '@/clients/run-command';
import { KEPT_BACKUP_COUNT } from '@/utils/backup-names';

import { createBackup } from './create-backup';
import { restoreBackup } from './restore-backup';
import { saveHandbook } from './save-handbook';
import { createFakeDatabaseServer, createFakeStore } from './test-backup';

const COMMIT = 'a'.repeat(40);
const DATE = new Date('2027-02-01T10:00:00Z');
const NAME = 'backup-2027-02-01-100000';
const FOREIGN_NAMES = ['2026-12-28', 'unfinished-backup-2020-01-01-000000'];

const OLD_NAMES = Array.from({ length: KEPT_BACKUP_COUNT }, (_, i) => `backup-2026-01-01-12000${String(i)}`);

let testDirectory = '';

/** The real `tar`, but no real Git: the handbook of the test is not a repository. */
const runTestCommand = (options: CommandOptions) => {
  if (options.program !== 'git') {
    return runCommand(options);
  }

  const output = options.commandArguments[0] === 'rev-parse' ? `${COMMIT}\n` : '';

  return Promise.resolve(output);
};

const createPaths = () => {
  return {
    backupsDirectory: path.join(testDirectory, 'backups'),
    runsDirectory: path.join(testDirectory, 'evals/runs'),
    storeDirectory: path.join(testDirectory, 'store'),
    handbookFolder: path.join(testDirectory, 'gitlab/content/handbook/support')
  };
};

const createFile = (filePath: string) => {
  mkdirSync(path.dirname(filePath), { recursive: true });
  writeFileSync(filePath, 'text');
};

const createProject = async () => {
  const paths = createPaths();
  const { backupsDirectory, handbookFolder, runsDirectory } = paths;

  createFile(path.join(handbookFolder, 'page.md'));
  createFile(path.join(testDirectory, 'gitlab/assets/includes/part.md'));
  createFile(path.join(runsDirectory, 'run.jsonl'));
  await saveHandbook({ folder: handbookFolder, backupsDirectory, runCommand: runTestCommand });

  for (const name of [...OLD_NAMES, ...FOREIGN_NAMES]) {
    createFile(path.join(backupsDirectory, name, 'handbook.dump'));
  }

  const { databaseServer } = createFakeDatabaseServer();

  return { ...paths, databaseServer, runCommand: runTestCommand, date: DATE };
};

beforeEach(() => {
  testDirectory = mkdtempSync(path.join(tmpdir(), 'backup-'));
});

afterEach(() => {
  rmSync(testDirectory, { recursive: true });
});

describe('createBackup', () => {
  it('saves the databases, the runs and the handbook with its commit, here and in the store', async () => {
    const project = await createProject();
    const { store } = createFakeStore(project);
    const { directory } = await createBackup({ ...project, store });
    const names = readdirSync(directory);
    const version: unknown = JSON.parse(readFileSync(path.join(directory, 'handbook-version.json'), 'utf8'));

    expect(names.sort()).toEqual([
      'SHA256SUMS',
      'evals-runs.tar.gz',
      'handbook-version.json',
      'handbook.dump',
      'handbook.tar.gz'
    ]);
    expect(readdirSync(path.join(project.storeDirectory, NAME)).sort()).toEqual(names);
    expect(version).toEqual({ commit: COMMIT, folder: 'content/handbook/support', hasLocalChanges: false });
  });

  it('packs the pages and the texts they include', async () => {
    const { backupsDirectory } = await createProject();
    const commandArguments = ['-tzf', path.join(backupsDirectory, 'handbook.tar.gz')];
    const packedNames = await runCommand({ program: 'tar', commandArguments });

    expect(packedNames).toContain('content/handbook/support/page.md');
    expect(packedNames).toContain('assets/includes/part.md');
  });

  it('then deletes only the oldest backup on both sides', async () => {
    const project = await createProject();
    const { store, deletedNames } = createFakeStore({ ...project, names: [...OLD_NAMES, 'v1.0.0'] });

    await createBackup({ ...project, store });

    const expectedNames = [...OLD_NAMES.slice(1), ...FOREIGN_NAMES, NAME, 'handbook.tar.gz'];

    expect(deletedNames).toEqual([OLD_NAMES[0]]);
    expect(readdirSync(project.backupsDirectory).sort()).toEqual(expectedNames.sort());
  });

  it('deletes nothing when the upload failed, and its folder does not look like a backup', async () => {
    const project = await createProject();
    const publishError = new Error('no network');
    const { store, deletedNames } = createFakeStore({ ...project, names: OLD_NAMES, publishError });

    await expect(createBackup({ ...project, store })).rejects.toThrow('no network');

    const localNames = readdirSync(project.backupsDirectory);

    expect(deletedNames).toEqual([]);
    expect(localNames).toEqual(expect.arrayContaining([...OLD_NAMES, ...FOREIGN_NAMES, `unfinished-${NAME}`]));
    expect(localNames).not.toContain(NAME);
  });

  it('stops before the dumps when the pages of the handbook were never saved', async () => {
    const project = await createProject();
    const { store } = createFakeStore(project);

    rmSync(path.join(project.backupsDirectory, 'handbook.tar.gz'));

    await expect(createBackup({ ...project, store })).rejects.toThrow('pnpm backup --handbook');
  });
});

describe('restoreBackup', () => {
  const publish = async () => {
    const project = await createProject();
    const { store } = createFakeStore(project);

    await createBackup({ ...project, store });

    return { ...project, store, databaseName: 'handbook', backupName: undefined };
  };

  it('creates a missing database, restores it and then runs Flyway', async () => {
    const options = await publish();
    const { databaseServer, calls } = createFakeDatabaseServer();
    const { name, rowCounts } = await restoreBackup({ ...options, databaseServer });

    expect(name).toBe(NAME);
    expect(calls).toEqual(['create', 'restore', 'migrate']);
    expect(rowCounts).toEqual({ documents: 1, chunks: 2, vectors: 2 });
  });

  it('restores nothing when a file was changed', async () => {
    const options = await publish();
    const { databaseServer, calls } = createFakeDatabaseServer();

    writeFileSync(path.join(options.storeDirectory, NAME, 'handbook.dump'), 'changed');

    await expect(restoreBackup({ ...options, databaseServer })).rejects.toThrow('its SHA-256 is different');
    expect(calls).toEqual([]);
  });

  it('refuses a database that already has tables', async () => {
    const options = await publish();
    const { databaseServer, calls } = createFakeDatabaseServer({ tableCount: 4 });

    await expect(restoreBackup({ ...options, databaseServer })).rejects.toThrow('already has tables');
    expect(calls).toEqual([]);
  });

  it('refuses a name that is not a backup in the store', async () => {
    const options = await publish();

    await expect(restoreBackup({ ...options, backupName: '../other' })).rejects.toThrow('There is no backup');
  });
});
