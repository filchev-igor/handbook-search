import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { findRepositoryRoot } from './find-repository-root';

let temporaryDirectory = '';

const createDirectory = (relativePath: string) => {
  const directory = path.join(temporaryDirectory, relativePath);

  mkdirSync(directory, { recursive: true });

  return directory;
};

const createWorkspaceFile = (directory: string) => {
  const filePath = path.join(directory, 'pnpm-workspace.yaml');

  writeFileSync(filePath, '');
};

beforeEach(() => {
  const prefix = path.join(tmpdir(), 'repository-root-');

  temporaryDirectory = mkdtempSync(prefix);
});

afterEach(() => {
  rmSync(temporaryDirectory, { recursive: true, force: true });
});

describe('findRepositoryRoot', () => {
  it('finds the root from a folder at any depth', () => {
    const shallowDirectory = createDirectory('apps');
    const deepDirectory = createDirectory('apps/api-node/src/services/evals/answers');

    createWorkspaceFile(temporaryDirectory);

    const rootFromShallow = findRepositoryRoot(shallowDirectory);
    const rootFromDeep = findRepositoryRoot(deepDirectory);

    expect(rootFromShallow).toBe(temporaryDirectory);
    expect(rootFromDeep).toBe(temporaryDirectory);
  });

  it('returns the folder itself when the workspace file is in it', () => {
    createWorkspaceFile(temporaryDirectory);

    const repositoryRoot = findRepositoryRoot(temporaryDirectory);

    expect(repositoryRoot).toBe(temporaryDirectory);
  });

  it('stops at the nearest workspace file', () => {
    const innerRoot = createDirectory('inner');
    const startDirectory = createDirectory('inner/apps');

    createWorkspaceFile(temporaryDirectory);
    createWorkspaceFile(innerRoot);

    const repositoryRoot = findRepositoryRoot(startDirectory);

    expect(repositoryRoot).toBe(innerRoot);
  });

  it('fails clearly when no parent folder has the workspace file', () => {
    const startDirectory = createDirectory('apps/api-node');

    expect(() => findRepositoryRoot(startDirectory)).toThrow('pnpm-workspace.yaml was not found');
  });
});
