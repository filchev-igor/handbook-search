import { describe, expect, it } from 'vitest';

import { createGithubBackupStore } from './github-backup-store';
import type { CommandOptions } from './run-command';

const NAME = 'backup-2027-01-01-120000';
const SHA256 = 'a'.repeat(64);
const FILES = [{ name: 'handbook.dump', filePath: '/backups/handbook.dump', sha256: SHA256 }];

type GithubState = {
  isPrivate?: boolean;
  digest?: string | null;
};

/** Answers like `gh` and remembers the commands. */
const createStore = ({ isPrivate = true, digest = `sha256:${SHA256}` }: GithubState = {}) => {
  const commands: string[] = [];

  const runCommand = ({ commandArguments }: CommandOptions) => {
    const command = commandArguments.join(' ');

    commands.push(command);

    if (command.includes('/releases?')) {
      const assets = [{ name: 'handbook.dump', digest }];
      const releases = [
        { tag_name: NAME, draft: true, assets },
        { tag_name: 'backup-2026-12-31-120000', draft: false, assets }
      ];

      const releasesJson = JSON.stringify(releases);

      return Promise.resolve(releasesJson);
    }

    const repositoryJson = JSON.stringify({ private: isPrivate });

    return Promise.resolve(repositoryJson);
  };

  return { store: createGithubBackupStore({ repository: 'owner/backups', runCommand }), commands };
};

const findCommand = (commands: string[], start: string) => {
  return commands.find((command) => command.startsWith(start));
};

describe('createGithubBackupStore', () => {
  it('uploads a draft and publishes it after the check of the sums', async () => {
    const { store, commands } = createStore();

    await store.publishBackup({ name: NAME, files: FILES });

    const createCommand = findCommand(commands, 'release create');

    expect(createCommand).toMatch(/\/backups\/handbook\.dump --repo owner\/backups --draft/);
    expect(commands.at(-1)).toMatch(/^release edit \S+ --repo owner\/backups --draft=false$/);
  });

  it.each([{ digest: `sha256:${'b'.repeat(64)}` }, { digest: null }])(
    'leaves a draft when GitHub has another sum: $digest',
    async ({ digest }) => {
      const { store, commands } = createStore({ digest });

      await expect(store.publishBackup({ name: NAME, files: FILES })).rejects.toThrow('stays a draft');
      expect(findCommand(commands, 'release edit')).toBeUndefined();
    }
  );

  it('uploads nothing to a public repository', async () => {
    const { store, commands } = createStore({ isPrivate: false });

    await expect(store.publishBackup({ name: NAME, files: FILES })).rejects.toThrow('is public');
    expect(findCommand(commands, 'release create')).toBeUndefined();
  });

  it('does not list drafts as backups', async () => {
    const { store } = createStore();

    await expect(store.listBackupNames()).resolves.toEqual(['backup-2026-12-31-120000']);
  });
});
