// The running Laravel backend for check-ask.js: a question to it, its page in the test database, its logs and the container
// of PHP.
/* global fetch, URL */
import assert from 'node:assert/strict';
import { execFile, spawn } from 'node:child_process';
import { once } from 'node:events';
import { performance } from 'node:perf_hooks';
import process from 'node:process';
import { setTimeout as sleep } from 'node:timers/promises';
import { promisify } from 'node:util';

const API_URL = process.env.API_URL ?? 'http://127.0.0.1:8000';
const ASK_URL = new URL('/api/ask', API_URL);
const HEALTH_URL = new URL('/api/health', API_URL);
const START_LIMIT_MS = 30_000;
const MAX_START_ATTEMPTS = 3;
const SOURCE_PATH = 'check-ask.md';
export const LOG_POLL_MS = 200;
export const SHORT_QUESTION = 'Who is on call?';
export const DELETE_PAGE_SQL = `DELETE FROM documents WHERE source_path = '${SOURCE_PATH}';`;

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

// A run that was killed may have left its page.
export const REPLACE_PAGE_SQL = DELETE_PAGE_SQL + INSERT_PAGE_SQL;

export const runCommand = promisify(execFile);

/** Always the test database, whatever the backend uses. */
export const runSql = async (sql) => {
  const psqlCommand = 'psql --quiet --set ON_ERROR_STOP=1 -U "$POSTGRES_USER" -d handbook_test';
  const psql = spawn('docker', ['compose', 'exec', '-T', 'db', 'sh', '-c', psqlCommand], {
    stdio: ['pipe', 'inherit', 'inherit']
  });

  psql.stdin.end(sql);

  const [exitCode] = await once(psql, 'close');

  assert.equal(exitCode, 0, 'the SQL failed');
};

export const readLogSince = async ({ service, startedAt }) => {
  const { stdout, stderr } = await runCommand('docker', [
    'compose',
    '--profile',
    'laravel',
    'logs',
    '--no-log-prefix',
    '--since',
    startedAt.toISOString(),
    service
  ]);

  return stdout + stderr;
};

export const askQuestion = async ({ question, signal }) => {
  const response = await fetch(ASK_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ question }),
    signal
  });

  assert.equal(response.status, 200);

  return response;
};

const readContainerStatus = async (containerId) => {
  const { stdout } = await runCommand('docker', ['inspect', '--format', '{{.State.Status}}', containerId]);

  return stdout.trim();
};

/**
 * Starts the container and looks whether it really runs. Not with `compose start`: once in the CI it ended without an error
 * right after the stop, and PHP never started.
 */
export const startContainer = async (containerId) => {
  let status = 'exited';

  for (let attempt = 1; attempt <= MAX_START_ATTEMPTS && status !== 'running'; attempt += 1) {
    await runCommand('docker', ['start', containerId]);
    await sleep(LOG_POLL_MS);
    status = await readContainerStatus(containerId);
  }

  const statusMessage = `the container of PHP did not start again, its status is "${status}"`;

  assert.equal(status, 'running', statusMessage);
};

/**
 * Nginx looks for the address of PHP every 10 s, 5 s after a failed lookup, and answers 502 or 504 until then.
 */
export const waitForBackend = async (containerId) => {
  const startedAt = performance.now();
  let httpStatus = 0;

  while (httpStatus !== 200 && performance.now() - startedAt < START_LIMIT_MS) {
    await sleep(LOG_POLL_MS);

    const response = await fetch(HEALTH_URL);

    httpStatus = response.status;
  }

  const status = await readContainerStatus(containerId);
  const message = `no answer 200 after the stop: Nginx gives ${String(httpStatus)}, the container of PHP is "${status}"`;

  assert.equal(httpStatus, 200, message);
};
