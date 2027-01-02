// The stack of compose.production.yml for check-production.js: a project, ports, passwords and a certificate of its own, the
// database in memory (docker-compose.drill.yml) and fake providers. The real databases and .env are not touched, and nothing
// is paid.
import assert from 'node:assert/strict';
import { execFile, spawn } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { once } from 'node:events';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import process from 'node:process';
import { getCACertificates, setDefaultCACertificates } from 'node:tls';
import { promisify } from 'node:util';

const BACKENDS = {
  node: { service: 'api-node', webService: 'web-node', httpPort: '8091', httpsPort: '8491' },
  laravel: { service: 'api-laravel', webService: 'web-laravel', httpPort: '8092', httpsPort: '8492' }
};
// Not the default 0, so the check sees that the setting arrives.
const HSTS_MAX_AGE = '300';
// The same tag as in compose.production.yml.
const WEB_IMAGE = `ghcr.io/filchev-igor/handbook-search-web:${process.env.IMAGE_TAG || 'local'}`;
const NGINX_USER_ID = '101';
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

/**
 * Makes a certificate for one day in a closed temporary folder, and this process trusts it: a wrong certificate fails the
 * check, as it would in a browser.
 */
const createCertificate = async () => {
  const folder = await mkdtemp(join(tmpdir(), 'handbook-smoke-'));
  const certificateFile = join(folder, 'certificate.pem');
  const keyFile = join(folder, 'key.pem');
  const openSslArguments = ['req', '-x509', '-newkey', 'ec', '-pkeyopt', 'ec_paramgen_curve:prime256v1', '-nodes'];

  openSslArguments.push('-days', '1', '-subj', '/CN=localhost', '-addext', 'subjectAltName=DNS:localhost,IP:127.0.0.1');
  openSslArguments.push('-keyout', keyFile, '-out', certificateFile);
  await runFile('openssl', openSslArguments);

  // openssl gives the key mode 600. As on a real machine, its owner is the user of Nginx; a container needs no sudo for that.
  const chownArguments = ['run', '--rm', '--network', 'none', '--user', '0', '--entrypoint', 'chown'];

  await runFile('docker', [...chownArguments, '--volume', `${folder}:/tls`, WEB_IMAGE, NGINX_USER_ID, '/tls/key.pem']);

  const certificate = await readFile(certificateFile, 'utf8');

  setDefaultCACertificates([...getCACertificates('default'), certificate]);

  return { folder, certificateFile, keyFile };
};

export const createSmokeStack = async (backend) => {
  const settings = BACKENDS[backend];

  assert.ok(settings, 'BACKEND must be node or laravel');

  const { service, webService, httpPort, httpsPort } = settings;
  const readerPassword = createPassword();
  const { folder: certificateFolder, certificateFile, keyFile } = await createCertificate();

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
    WEB_PORT: httpPort,
    HTTPS_PORT: httpsPort,
    HSTS_MAX_AGE,
    TLS_CERTIFICATE_FILE: certificateFile,
    TLS_KEY_FILE: keyFile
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

  /**
   * Looks for connections to the database over the network, up to 5 s or until it sees one. `started` is the moment to ask a
   * question: `docker exec` alone may take longer than the whole answer. `users` are the roles of these connections.
   */
  const watchDatabaseUsers = () => {
    const sql = 'SELECT DISTINCT usename FROM pg_stat_activity WHERE client_addr IS NOT NULL';
    const look = `users=$(psql -At -U "$POSTGRES_USER" -d "$POSTGRES_DB" -c "${sql}")`;
    const command = `echo started; for i in $(seq 100); do ${look}; [ -n "$users" ] && break; sleep 0.05; done; echo "$users"`;
    const watch = runFile('docker', [...composeArguments, 'exec', '-T', 'db', 'sh', '-c', command], {
      env: environment
    });

    return {
      started: once(watch.child.stdout, 'data'),
      users: watch.then(({ stdout }) => stdout.replace('started', '').trim())
    };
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

  /** Nginx counts the requests in its memory, so after a restart it starts from zero. */
  const resetRateLimit = async () => {
    await runCompose(['restart', '--no-deps', '--timeout', '1', webService]);

    // Not `up --wait`: the healthcheck of Docker asks only every 5 s. curl repeats while Nginx starts.
    const curlArguments = [
      '--silent',
      '--fail',
      '--insecure',
      '--retry',
      '50',
      '--retry-delay',
      '0',
      '--retry-max-time',
      '30'
    ];

    await runFile('curl', [...curlArguments, '--retry-all-errors', `https://127.0.0.1:${httpsPort}/api/health`]);
  };

  /** The database lives in memory, so nothing is left. */
  const remove = async () => {
    await runCompose(['down', '--timeout', '5']);
    await rm(certificateFolder, { recursive: true });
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
    baseUrl: `https://127.0.0.1:${httpsPort}`,
    httpUrl: `http://127.0.0.1:${httpPort}`,
    hstsMaxAge: HSTS_MAX_AGE,
    runCompose,
    runSqlAsReader,
    watchDatabaseUsers,
    start,
    resetRateLimit,
    remove,
    printLogs,
    stopContainer
  };
};
