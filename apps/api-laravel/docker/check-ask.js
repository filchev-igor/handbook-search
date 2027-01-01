// `node --test apps/api-laravel/docker/check-ask.js`: the stream of /api/ask through the real Nginx and PHP-FPM. PHPUnit sees
// neither the buffers between them nor a client that leaves. It needs the backend with fake providers and the test
// database, so it costs nothing (README.md); it adds one page there and removes it at the end.
/* global AbortController, fetch, TextDecoder, URL */
import assert from 'node:assert/strict';
import { execFile, spawn } from 'node:child_process';
import { once } from 'node:events';
import { performance } from 'node:perf_hooks';
import process from 'node:process';
import { after, before, test } from 'node:test';
import { setTimeout as sleep } from 'node:timers/promises';
import { promisify } from 'node:util';

const API_URL = process.env.API_URL ?? 'http://127.0.0.1:8000';
const ASK_URL = new URL('/api/ask', API_URL);
const HEALTH_URL = new URL('/api/health', API_URL);
const START_LIMIT_MS = 30_000;
const MAX_START_ATTEMPTS = 3;
// One pause of the fake model is 150 ms: at least a part of the answer was written after the signal.
const MIN_REST_MS = 100;
const HEARTBEAT = ':\n\n';
const LEFT_LOG_LINE =
  /"client left before the end of the answer","context":\{"provider":"fake","model":"fake-llm","elapsedMs":\d+\}/;
// The fake model writes a piece every 150 ms, or is silent for 30 s before its answer.
const LONG_QUESTION = 'Who is on call for an expense?';
const SILENT_QUESTION = 'Who is on call after a silence?';
const SHORT_QUESTION = 'Who is on call?';
// It takes about 1 s; the rest is for a slow machine. Far less than the 30 s of the fake model.
const STOP_LIMIT_MS = 10_000;
const STILL_WORKING_MESSAGE = `the work went on for more than ${String(STOP_LIMIT_MS)} ms after the client had left`;
// How Nginx logs an answer (log_format in nginx.conf): the number is the bytes of its body.
const ACCESS_LOG_LINE = /"method":"POST","path":"\/api\/ask","status":200,"bodyBytes":(\d+)/g;
// A heartbeat as it goes over HTTP/1.1: its length, a line break, the text, a line break.
const HEARTBEAT_CHUNK_BYTES = `3\r\n${HEARTBEAT}\r\n`.length;
const LOG_POLL_MS = 200;
// Five pieces of text and the end, 150 ms apart: a buffer on the way would join them into one.
const MIN_PIECES = 5;
const SOURCE_PATH = 'check-ask.md';
const DELETE_PAGE_SQL = `DELETE FROM documents WHERE source_path = '${SOURCE_PATH}';`;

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
const REPLACE_PAGE_SQL = DELETE_PAGE_SQL + INSERT_PAGE_SQL;

const runCommand = promisify(execFile);

/** Always the test database, whatever the backend uses. */
const runSql = async (sql) => {
  const psqlCommand = 'psql --quiet --set ON_ERROR_STOP=1 -U "$POSTGRES_USER" -d handbook_test';
  const psql = spawn('docker', ['compose', 'exec', '-T', 'db', 'sh', '-c', psqlCommand], {
    stdio: ['pipe', 'inherit', 'inherit']
  });

  psql.stdin.end(sql);

  const [exitCode] = await once(psql, 'close');

  assert.equal(exitCode, 0, 'the SQL failed');
};

const readLogSince = async ({ service, startedAt }) => {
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

const askQuestion = async ({ question, signal }) => {
  const response = await fetch(ASK_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ question }),
    signal
  });

  assert.equal(response.status, 200);

  return response;
};

/** Leaves after the first piece of the stream and waits until the log says that the work has stopped. */
const checkLeaving = async ({ question, firstPiece }) => {
  const startedAt = new Date();
  const controller = new AbortController();
  const response = await askQuestion({ question, signal: controller.signal });
  const { value: firstBytes } = await response.body.getReader().read();
  const firstText = new TextDecoder().decode(firstBytes);
  const firstTextMessage = `the stream began with ${JSON.stringify(firstText)}`;

  assert.ok(firstText.startsWith(firstPiece), firstTextMessage);
  controller.abort();

  const leftAt = performance.now();
  let hasStopped = false;

  while (!hasStopped && performance.now() - leftAt < STOP_LIMIT_MS) {
    await sleep(LOG_POLL_MS);

    const log = await readLogSince({ service: 'api-laravel', startedAt });

    hasStopped = LEFT_LOG_LINE.test(log);
  }

  assert.ok(hasStopped, STILL_WORKING_MESSAGE);

  return startedAt;
};

/**
 * Nginx must close its side at once. With `fastcgi_ignore_client_abort on` it goes on passing heartbeats to nobody until a
 * write fails, so the work stops too, only seconds later: the time alone would not show the mistake for sure.
 */
const checkSilentLeaving = async () => {
  const startedAt = await checkLeaving({ question: SILENT_QUESTION, firstPiece: HEARTBEAT });
  const accessLog = await readLogSince({ service: 'api-laravel-nginx', startedAt });
  const [, sentBytes] = [...accessLog.matchAll(ACCESS_LOG_LINE)].at(-1) ?? [];

  assert.equal(Number(sentBytes), HEARTBEAT_CHUNK_BYTES, 'Nginx went on sending after the client had left');
};

const checkPieces = async () => {
  const response = await askQuestion({ question: SHORT_QUESTION });
  const decoder = new TextDecoder();
  const pieces = [];

  for await (const bytes of response.body) {
    pieces.push(decoder.decode(bytes));
  }

  const text = pieces.join('');
  const hasManyPieces = pieces.length >= MIN_PIECES;
  const pieceCountMessage = `the answer came in ${String(pieces.length)} pieces`;

  assert.ok(hasManyPieces, pieceCountMessage);
  assert.match(text, /^event: token\ndata: \{"text":"The support "\}\n\n/);
  assert.match(text, /event: done\ndata: \{"isCovered":true,.*"url":"https:\/\/example\.com\/on-call"\}\]\}\n\n$/);
};

/** Laravel logs the answer and Nginx the request: the id that the client got must find both lines. */
const checkSharedId = async () => {
  const startedAt = new Date();
  const response = await askQuestion({ question: SHORT_QUESTION });
  const requestId = response.headers.get('x-request-id') ?? 'missing';
  const idField = `"requestId":"${requestId}"`;

  await response.text();
  // Docker writes the last lines a moment after the answer.
  await sleep(LOG_POLL_MS);

  const [laravelLog, accessLog] = await Promise.all([
    readLogSince({ service: 'api-laravel', startedAt }),
    readLogSince({ service: 'api-laravel-nginx', startedAt })
  ]);
  const answerLines = laravelLog.split('\n').filter((line) => line.includes('"answer done"') && line.includes(idField));
  const accessLines = accessLog.split('\n').filter((line) => line.includes(idField));

  assert.equal(answerLines.length, 1, 'the log of Laravel has no line of this answer with its id');
  assert.equal(accessLines.length, 1, 'the log of Nginx must have exactly one line with the id');
  assert.equal(JSON.parse(accessLines[0]).path, '/api/ask');
};

const readContainerStatus = async (containerId) => {
  const { stdout } = await runCommand('docker', ['inspect', '--format', '{{.State.Status}}', containerId]);

  return stdout.trim();
};

/**
 * Starts the container and looks whether it really runs. Not with `compose start`: once in the CI it ended without an error
 * right after the stop, and PHP never started.
 */
const startContainer = async (containerId) => {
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
const waitForBackend = async (containerId) => {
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

/** The signal of `docker stop`, sent directly: compose alone needs longer than this answer takes. */
const checkStop = async () => {
  const { stdout } = await runCommand('docker', ['compose', '--profile', 'laravel', 'ps', '--quiet', 'api-laravel']);
  const containerId = stdout.trim();
  const response = await askQuestion({ question: SHORT_QUESTION });
  const reader = response.body.getReader();
  const { value: firstBytes } = await reader.read();
  const decoder = new TextDecoder();
  let text = decoder.decode(firstBytes);

  await runCommand('docker', ['kill', '--signal', 'QUIT', containerId]);

  const signalledAt = performance.now();

  try {
    for (let part = await reader.read(); !part.done; part = await reader.read()) {
      text += decoder.decode(part.value);
    }

    const restMs = performance.now() - signalledAt;
    const isWrittenAfterSignal = restMs > MIN_REST_MS;

    assert.match(text, /event: done\ndata: .*\n\n$/, 'the answer was cut when PHP was asked to stop');
    assert.ok(isWrittenAfterSignal, 'the answer was over before the signal, so this run shows nothing');
    await runCommand('docker', ['wait', containerId]);
  } finally {
    await startContainer(containerId);
    await waitForBackend(containerId);
  }
};

before(async () => {
  await runSql(REPLACE_PAGE_SQL);
});

after(async () => {
  await runSql(DELETE_PAGE_SQL);
});

test('the answer comes piece by piece', checkPieces);

test('one id finds the answer in the log of Laravel and of Nginx', checkSharedId);

test('the work stops when the client leaves in the middle of the text', async () => {
  await checkLeaving({ question: LONG_QUESTION, firstPiece: 'event: token' });
});

test('the work stops when the client leaves while the model is silent', checkSilentLeaving);

// The last one: it stops the container of PHP and starts it again.
test('an open answer is finished when PHP is asked to stop', checkStop);
