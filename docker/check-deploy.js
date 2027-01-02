// `BACKEND=node node --test docker/check-deploy.js` (or BACKEND=laravel): deploy.sh with three trial versions made from the
// built images: a good one, one with a new migration, one whose backend does not start. A project of its own, fake providers and
// the database in memory, so the real ones are not touched. Both backends may run at the same time. It costs nothing.
/* global fetch */
import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { mkdtemp, readdir, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import process from 'node:process';
import { after, test } from 'node:test';
import { promisify } from 'node:util';

import { createSmokeSettings, IMAGE_PREFIX, INSERT_PAGE_SQL } from './smoke-settings.js';
import { createTrialVersions, createVersion } from './trial-versions.js';

const PORTS = {
  node: { httpPort: '8093', httpsPort: '8493' },
  laravel: { httpPort: '8094', httpsPort: '8494' }
};
const TIMEOUT_SECONDS = '60';
// The broken version never starts, so the whole time is waited. The version before it needs about 6 s to come back.
const BROKEN_TIMEOUT_SECONDS = '15';

const runFile = promisify(execFile);
const backend = process.env.BACKEND ?? '';
const { httpPort, httpsPort } = PORTS[backend] ?? {};
const settings = await createSmokeSettings({ backend, httpPort, httpsPort });
const { service, environment: smokeEnvironment, certificateFolder } = settings;
const healthUrl = `https://127.0.0.1:${httpsPort}/api/health`;
const statePrefix = join(tmpdir(), 'handbook-deploy-');
const stateFolder = await mkdtemp(statePrefix);
const versionFile = join(stateFolder, 'version');
const dumpFolder = join(stateFolder, 'dumps');
const versions = await createTrialVersions(service);

const environment = {
  ...smokeEnvironment,
  BACKEND: backend,
  COMPOSE_PROJECT_NAME: `handbook-deploy-${backend}`,
  COMPOSE_FILE: 'compose.production.yml:docker-compose.drill.yml',
  COMPOSE_PROFILES: backend,
  DEPLOY_STATE_FOLDER: stateFolder,
  DEPLOY_TIMEOUT_SECONDS: TIMEOUT_SECONDS
};

const runDocker = async (commandArguments) => {
  const { stdout } = await runFile('docker', commandArguments, { env: environment });

  return stdout.trim();
};

const runSql = (sql) => {
  const command = 'psql -At --set ON_ERROR_STOP=1 -U "$POSTGRES_USER" -d "$POSTGRES_DB" -c "$1"';

  return runDocker(['compose', 'exec', '-T', 'db', 'sh', '-c', command, 'sh', sql]);
};

const deploy = async (version, changedSettings = {}) => {
  try {
    const { stderr } = await runFile('docker/deploy.sh', [version], { env: { ...environment, ...changedSettings } });

    return { exitCode: 0, errorText: stderr };
  } catch (error) {
    return { exitCode: error.code, errorText: error.stderr };
  }
};

/** The version in the container, the one in the file of deploy.sh and the health of the whole way must fit together. */
const checkRunningVersion = async (version) => {
  const containerId = await runDocker(['compose', 'ps', '--quiet', service]);
  const image = await runDocker(['inspect', '--format', '{{.Config.Image}}', containerId]);
  const savedVersion = await readFile(versionFile, 'utf8');
  const response = await fetch(healthUrl);
  const report = await response.json();
  const expectedImage = `${IMAGE_PREFIX}-${service}:${version}`;
  const expectedVersion = `${version} ${backend}\n`;

  assert.equal(image, expectedImage);
  assert.equal(savedVersion, expectedVersion);
  assert.deepEqual(report, { status: 'ok', database: 'up' });
};

const checkFirstDeploy = async () => {
  const { exitCode, errorText } = await deploy(versions.good);

  assert.equal(exitCode, 0, errorText);
  await checkRunningVersion(versions.good);
  await runSql(INSERT_PAGE_SQL);
};

const checkRefusedVersions = async () => {
  const unknownVersion = createVersion();
  const shortVersion = versions.good.slice(0, 12);

  for (const version of ['', 'latest', shortVersion, unknownVersion]) {
    const { exitCode } = await deploy(version);
    const failureMessage = `"${version}" was not refused`;

    assert.equal(exitCode, 1, failureMessage);
  }

  await checkRunningVersion(versions.good);
};

const checkMigration = async () => {
  const { exitCode, errorText } = await deploy(versions.migrated);
  const counts = await runSql('SELECT (SELECT count(*) FROM documents), (SELECT count(*) FROM deploy_check)');

  assert.equal(exitCode, 0, errorText);
  assert.equal(counts, '1|0');
  await checkRunningVersion(versions.migrated);
};

/** With the command of the runbook, into a second database beside the first one. */
const checkDump = async () => {
  const dumpNames = await readdir(dumpFolder);
  const nameEnding = `-before-${versions.migrated.slice(0, 12)}.dump`;
  const dumpName = dumpNames.find((name) => name.endsWith(nameEnding));

  assert.ok(dumpName, 'there is no dump from before the migration');

  const dumpFile = join(dumpFolder, dumpName);
  const dump = await readFile(dumpFile);
  const restoreCommand =
    'createdb -U "$POSTGRES_USER" restored && pg_restore -U "$POSTGRES_USER" -d restored --single-transaction --no-privileges';
  const restore = runFile('docker', ['compose', 'exec', '-T', 'db', 'sh', '-c', restoreCommand], { env: environment });

  restore.child.stdin.end(dump);
  await restore;

  const countCommand =
    'psql -At -U "$POSTGRES_USER" -d restored -c "SELECT (SELECT count(*) FROM chunks), to_regclass(\'deploy_check\') IS NULL"';
  const counts = await runDocker(['compose', 'exec', '-T', 'db', 'sh', '-c', countCommand]);

  assert.equal(counts, '1|t');
};

const checkBrokenVersion = async () => {
  const { exitCode, errorText } = await deploy(versions.broken, { DEPLOY_TIMEOUT_SECONDS: BROKEN_TIMEOUT_SECONDS });

  assert.equal(exitCode, 1, errorText);
  assert.match(errorText, /did not start, [0-9a-f]{40} is running again/);
  await checkRunningVersion(versions.migrated);
};

/** The database keeps the migration that the older version does not know. */
const checkRollback = async () => {
  const { exitCode, errorText } = await deploy(versions.good);
  const documentCount = await runSql('SELECT count(*) FROM documents');

  assert.equal(exitCode, 0, errorText);
  assert.equal(documentCount, '1');
  await checkRunningVersion(versions.good);
};

const removeEverything = async () => {
  await runDocker(['compose', 'down', '--timeout', '5']);
  await versions.remove();
  await rm(stateFolder, { recursive: true });
  await rm(certificateFolder, { recursive: true });
};

after(removeEverything);

test('the first deploy starts the version on an empty database', checkFirstDeploy);
test('a version that is not a full SHA or does not exist is refused, and the old one goes on', checkRefusedVersions);
test('a new version runs its migration and keeps the data', checkMigration);
test('the dump from before the migration can be restored', checkDump);
test('a version that does not start is replaced by the one before it', checkBrokenVersion);
test('an older version runs on a database with a newer migration', checkRollback);
