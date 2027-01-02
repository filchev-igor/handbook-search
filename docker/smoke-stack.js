// The stack of compose.production.yml for check-production.js: a project of its own with the settings of smoke-settings.js and
// the database in memory (docker-compose.drill.yml). The real databases and .env are not touched, and nothing is paid.
import assert from 'node:assert/strict';
import { execFile, spawn } from 'node:child_process';
import { once } from 'node:events';
import { rm } from 'node:fs/promises';
import { promisify } from 'node:util';

import { createSmokeSettings, INSERT_PAGE_SQL } from './smoke-settings.js';

const PORTS = {
  node: { httpPort: '8091', httpsPort: '8491' },
  laravel: { httpPort: '8092', httpsPort: '8492' }
};

const runFile = promisify(execFile);

export const createSmokeStack = async (backend) => {
  const ports = PORTS[backend];

  assert.ok(ports, 'BACKEND must be node or laravel');

  const { httpPort, httpsPort } = ports;
  const settings = await createSmokeSettings({ backend, httpPort, httpsPort });
  const { service, webService, readerPassword, certificateFolder, environment, hstsMaxAge } = settings;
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
    hstsMaxAge,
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
