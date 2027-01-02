// The stack of compose.production.yml for check-production.js: a project, a port and passwords of its own, the database in
// memory (docker-compose.drill.yml) and fake providers. The real databases and .env are not touched, and nothing is paid.
import assert from 'node:assert/strict';
import { execFile, spawn } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { once } from 'node:events';
import process from 'node:process';
import { promisify } from 'node:util';

const BACKENDS = {
  node: { service: 'api-node', webService: 'web-node', port: '8091' },
  laravel: { service: 'api-laravel', webService: 'web-laravel', port: '8092' }
};
const SOURCE_PATH = 'check-production.md';

// The vector of the fake embedder for "on call": the second number is 1, the rest are 0.
const INSERT_PAGE_SQL = `
  WITH page AS (
    INSERT INTO documents (source_path, url, title, content_hash)
    VALUES ('${SOURCE_PATH}', 'https://example.com/on-call', 'On-Call Guide', 'hash')
    RETURNING id
  )
  INSERT INTO chunks (document_id, position, heading_path, content, embedding, embedding_model)
  SELECT id, 0, 'On-Call Guide', 'The manager is on call.', ('[0,1' || repeat(',0', 766) || ']')::vector,
    'fake-embedding/768/heading-content-v1'
  FROM page;`;

const runFile = promisify(execFile);

const createPassword = () => {
  return randomBytes(32).toString('hex');
};

export const createSmokeStack = (backend) => {
  const settings = BACKENDS[backend];

  assert.ok(settings, 'BACKEND must be node or laravel');

  const { service, webService, port } = settings;
  const readerPassword = createPassword();

  // Stronger than .env, so no key and no password of the real project gets into these containers.
  const environment = {
    ...process.env,
    POSTGRES_DB: 'handbook_test',
    POSTGRES_USER: 'handbook',
    POSTGRES_PASSWORD: createPassword(),
    HANDBOOK_READER_PASSWORD: readerPassword,
    EMBEDDING_PROVIDER: 'fake',
    LLM_PROVIDER: 'fake',
    EMBEDDING_TEXT_FORMAT: 'heading-content',
    RELEVANCE_THRESHOLD: '0.65',
    ALLOWED_HOSTNAMES: 'localhost 127.0.0.1',
    GEMINI_API_KEY: '',
    ANTHROPIC_API_KEY: '',
    LOG_LEVEL: 'info',
    WEB_PORT: port
  };

  const composeArguments = ['compose', '--project-name', `handbook-smoke-${backend}`];

  composeArguments.push('--file', 'compose.production.yml', '--file', 'docker-compose.drill.yml', '--profile', backend);

  const runCompose = async (commandArguments) => {
    const { stdout } = await runFile('docker', [...composeArguments, ...commandArguments], { env: environment });

    return stdout.trim();
  };

  /** As the owner of the database, through the socket inside its container. */
  const runSql = async (sql) => {
    const command = 'psql -At --set ON_ERROR_STOP=1 -U "$POSTGRES_USER" -d "$POSTGRES_DB" -c "$1"';

    return runCompose(['exec', '-T', 'db', 'sh', '-c', command, 'sh', sql]);
  };

  /** As the role of the APIs, with its password; gives the exit code and the error of PostgreSQL. */
  const runSqlAsReader = async (sql) => {
    const command = 'psql -h db -U handbook_reader -d "$POSTGRES_DB" -c "$1"';
    const commandArguments = ['exec', '-T', '-e', `PGPASSWORD=${readerPassword}`, 'db', 'sh', '-c', command, 'sh', sql];

    try {
      await runCompose(commandArguments);

      return { exitCode: 0, errorText: '' };
    } catch (error) {
      return { exitCode: error.code, errorText: error.stderr };
    }
  };

  const start = async () => {
    await runCompose(['up', '--detach', '--no-build', '--wait', '--wait-timeout', '90']);
    await runSql(INSERT_PAGE_SQL);
  };

  /** The database lives in memory, so nothing is left. */
  const remove = async () => {
    await runCompose(['down', '--timeout', '5']);
  };

  const printLogs = async () => {
    const logs = spawn('docker', [...composeArguments, 'logs', '--tail', '40'], { env: environment, stdio: 'inherit' });

    await once(logs, 'close');
  };

  /** Starts `docker stop`, which waits for the container to end; gives a promise of that. */
  const stopContainer = (containerId) => {
    return runFile('docker', ['stop', '--timeout', '30', containerId]);
  };

  return {
    service,
    webService,
    baseUrl: `http://127.0.0.1:${port}`,
    runCompose,
    runSql,
    runSqlAsReader,
    start,
    remove,
    printLogs,
    stopContainer
  };
};
