// Trial versions for check-deploy.js: the built images under new tags that look like the SHA of a commit, some with a change.
import { execFile } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { promisify } from 'node:util';

import { BUILT_TAG, IMAGE_PREFIX } from './smoke-settings.js';

// The newest version by far, so a real migration never gets its number.
const NEW_MIGRATION = 'V9999__deploy_check.sql';
const ADD_MIGRATION = `RUN echo 'CREATE TABLE deploy_check (id bigint);' > /flyway/sql/${NEW_MIGRATION}`;

const runFile = promisify(execFile);

export const createVersion = () => {
  return randomBytes(20).toString('hex');
};

/** Gives the names of the new images; `changes` are more lines of a Dockerfile for some of them. */
const createImages = async ({ service, version, changes }) => {
  const targets = [];

  for (const name of ['web', 'flyway', service]) {
    const source = `${IMAGE_PREFIX}-${name}:${BUILT_TAG}`;
    const target = `${IMAGE_PREFIX}-${name}:${version}`;
    const changedLines = changes[name] ?? [];
    const dockerfile = [`FROM ${source}`, ...changedLines].join('\n');
    const build = runFile('docker', ['build', '--quiet', '--tag', target, '-']);

    build.child.stdin.end(dockerfile);
    await build;
    targets.push(target);
  }

  return targets;
};

/** `service` is the backend: it is the one that does not start in the broken version. */
export const createTrialVersions = async (service) => {
  const good = createVersion();
  const migrated = createVersion();
  const broken = createVersion();
  const migratedChanges = { flyway: ['USER 0', ADD_MIGRATION, 'USER 1000'] };
  const brokenChanges = { [service]: ['CMD ["false"]'] };

  const images = await Promise.all([
    createImages({ service, version: good, changes: {} }),
    createImages({ service, version: migrated, changes: migratedChanges }),
    createImages({ service, version: broken, changes: brokenChanges })
  ]);

  const remove = async () => {
    await runFile('docker', ['image', 'rm', ...images.flat()]);
  };

  return { good, migrated, broken, remove };
};
