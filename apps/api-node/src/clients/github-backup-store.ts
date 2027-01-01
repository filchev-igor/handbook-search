// Backups as releases of a private GitHub repository, through `gh` and its login: no key of our own.
import { z } from 'zod';

import type { BackupFile, BackupStore } from '@/types/backup';

import type { RunCommand } from './run-command';

// The largest page of the API. We keep 10 backups, so one page is enough.
const RELEASES_PER_PAGE = 100;

const repositorySchema = z.object({ private: z.boolean() });

const releasesSchema = z.array(
  z.object({
    tag_name: z.string(),
    draft: z.boolean(),
    assets: z.array(z.object({ name: z.string(), digest: z.string().nullable() }))
  })
);

type StoreOptions = {
  /** `owner/name`. */
  repository: string;
  runCommand: RunCommand;
};

type Release = z.infer<typeof releasesSchema>[number];

type UploadCheck = {
  release: Release | undefined;
  files: BackupFile[];
};

const checkUpload = ({ release, files }: UploadCheck) => {
  for (const { name, sha256 } of files) {
    const asset = release?.assets.find((candidate) => candidate.name === name);

    if (asset?.digest !== `sha256:${sha256}`) {
      const message = `GitHub does not have the same ${name}; the release stays a draft`;

      throw new Error(message);
    }
  }
};

export const createGithubBackupStore = ({ repository, runCommand }: StoreOptions): BackupStore => {
  const runGh = (commandArguments: string[]) => {
    return runCommand({ program: 'gh', commandArguments });
  };

  // The backup holds the text of the handbook and the saved answers.
  const checkPrivate = async () => {
    const output = await runGh(['api', `repos/${repository}`]);
    const { private: isPrivate } = repositorySchema.parse(JSON.parse(output));

    if (!isPrivate) {
      const message = `${repository} is public: backups go only to a private repository`;

      throw new Error(message);
    }
  };

  const listReleases = async () => {
    const output = await runGh(['api', `repos/${repository}/releases?per_page=${String(RELEASES_PER_PAGE)}`]);

    return releasesSchema.parse(JSON.parse(output));
  };

  return {
    publishBackup: async ({ name, files }) => {
      await checkPrivate();

      const filePaths = files.map((file) => file.filePath);
      const texts = ['--title', name, '--notes', 'Made by `pnpm backup`. SHA256SUMS has the sums of the files.'];

      // A draft until the files are checked: an unfinished upload never looks like a backup.
      await runGh(['release', 'create', name, ...filePaths, '--repo', repository, '--draft', ...texts]);

      const releases = await listReleases();
      const release = releases.find((candidate) => candidate.tag_name === name);

      checkUpload({ release, files });
      await runGh(['release', 'edit', name, '--repo', repository, '--draft=false']);
    },

    listBackupNames: async () => {
      const releases = await listReleases();

      return releases.filter((release) => !release.draft).map((release) => release.tag_name);
    },

    deleteBackup: async (name) => {
      await runGh(['release', 'delete', name, '--repo', repository, '--yes', '--cleanup-tag']);
    },

    downloadBackup: async ({ name, directory }) => {
      await runGh(['release', 'download', name, '--repo', repository, '--dir', directory, '--clobber']);
    }
  };
};
