// `BACKEND=node node --test docker/check-production.js` (or BACKEND=laravel): starts the built production images, checks them
// through Nginx as a browser would, and removes them. The two backends may run at the same time. It costs nothing.
/* global fetch, TextDecoder, URL */
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { get } from 'node:http';
import { performance } from 'node:perf_hooks';
import process from 'node:process';
import { json } from 'node:stream/consumers';
import { after, before, test } from 'node:test';

import { createSmokeStack } from './smoke-stack.js';

const QUESTION = 'Who is on call?';
// Five pieces of text and the end, 150 ms apart: a buffer on the way would join them into one.
const MIN_PIECES = 5;
// One pause of the fake model is 150 ms: at least a part of the answer was written after the signal to stop.
const MIN_REST_MS = 100;
const REQUEST_ID_PATTERN = /^[0-9a-f]{32}$/;

const stack = createSmokeStack(process.env.BACKEND);

const PAGE_URL = new URL('/', stack.baseUrl);
const ASK_URL = new URL('/api/ask', stack.baseUrl);
const HEALTH_URL = new URL('/api/health', stack.baseUrl);
const UNKNOWN_ROUTE_URL = new URL('/api/unknown', stack.baseUrl);
const PROJECT_FILE_URL = new URL('/composer.json', stack.baseUrl);

const askQuestion = async () => {
  const response = await fetch(ASK_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ question: QUESTION })
  });

  assert.equal(response.status, 200);

  return response;
};

const readPieces = async (body) => {
  const decoder = new TextDecoder();
  const pieces = [];

  for await (const bytes of body) {
    pieces.push(decoder.decode(bytes, { stream: true }));
  }

  return pieces;
};

const checkPage = async () => {
  const page = await fetch(PAGE_URL);
  const html = await page.text();
  const [, scriptPath] = /<script[^>]+src="(\/assets\/[^"]+\.js)"/.exec(html) ?? [];

  assert.equal(page.status, 200);
  assert.equal(page.headers.get('cache-control'), 'no-cache');
  assert.ok(scriptPath, 'the page names no script in /assets/');

  const scriptUrl = new URL(scriptPath, stack.baseUrl);
  const script = await fetch(scriptUrl);

  await script.arrayBuffer();
  assert.equal(script.status, 200);
  assert.equal(script.headers.get('content-encoding'), 'gzip');
  assert.equal(script.headers.get('cache-control'), 'max-age=31536000');
};

const checkHealth = async () => {
  const response = await fetch(HEALTH_URL, { headers: { 'X-Request-Id': 'chosen-by-the-client' } });
  const report = await response.json();
  const requestId = response.headers.get('x-request-id') ?? '';

  assert.deepEqual(report, { status: 'ok', database: 'up' });
  // The id of the client is not used, and the header comes once: two would be joined with a comma.
  assert.match(requestId, REQUEST_ID_PATTERN);
};

const checkUnknownPaths = async () => {
  const route = await fetch(UNKNOWN_ROUTE_URL);
  const errorBody = await route.json();
  const projectFile = await fetch(PROJECT_FILE_URL);

  await projectFile.text();
  assert.deepEqual(errorBody, { status: 404, code: 'NOT_FOUND', message: 'This route does not exist.' });
  assert.equal(projectFile.status, 404);
};

// Not with `fetch`: it sends the Host of the address and drops ours without a word.
const checkForeignHost = async () => {
  const request = get(HEALTH_URL, { headers: { Host: 'evil.example' } });
  const [response] = await once(request, 'response');
  const errorBody = await json(response);

  assert.equal(response.statusCode, 400);
  assert.equal(errorBody.code, 'BAD_REQUEST');
};

/** While the answer is written, the API has an open connection: it must be the one of handbook_reader. */
const checkAnswer = async () => {
  const response = await askQuestion();
  const [pieces, users] = await Promise.all([
    readPieces(response.body),
    stack.runSql('SELECT DISTINCT usename FROM pg_stat_activity WHERE client_addr IS NOT NULL')
  ]);
  const text = pieces.join('');
  const hasManyPieces = pieces.length >= MIN_PIECES;
  const pieceCountMessage = `the answer came in ${String(pieces.length)} pieces`;

  assert.ok(hasManyPieces, pieceCountMessage);
  assert.match(text, /event: done\ndata: \{"isCovered":true,.*"url":"https:\/\/example\.com\/on-call"\}\]\}\n\n$/);
  assert.equal(users, 'handbook_reader');
};

const checkReaderRights = async () => {
  const { exitCode, errorText } = await stack.runSqlAsReader('DELETE FROM documents');

  assert.notEqual(exitCode, 0);
  assert.match(errorText, /permission denied for table documents/);
};

const checkUsers = async () => {
  const services = [stack.service, stack.webService];
  const userIdReads = services.map((service) => stack.runCompose(['exec', '-T', service, 'id', '-u']));
  const userIds = await Promise.all(userIdReads);
  const hasRoot = userIds.includes('0');

  assert.ok(!hasRoot, 'a container runs as root');
};

const checkStop = async () => {
  const containerId = await stack.runCompose(['ps', '--quiet', stack.service]);
  const response = await askQuestion();
  const stopped = stack.stopContainer(containerId);
  const stopCalledAt = performance.now();
  const pieces = await readPieces(response.body);
  const restMs = performance.now() - stopCalledAt;
  const isWrittenAfterSignal = restMs > MIN_REST_MS;

  await stopped;
  assert.match(pieces.join(''), /event: done\ndata: .*\n\n$/, 'the answer was cut when the backend was asked to stop');
  assert.ok(isWrittenAfterSignal, 'the answer was over before the signal, so this run shows nothing');
};

before(async () => {
  try {
    await stack.start();
  } catch (error) {
    await stack.printLogs();

    throw error;
  }
});

after(async () => {
  await stack.remove();
});

test('the page and its script are given out with the right cache times', checkPage);
test('the health check reaches the database, and the answer has one id made by Nginx', checkHealth);
test('an unknown route and a file of the project give 404', checkUnknownPaths);
test('a foreign Host is refused', checkForeignHost);
test('the answer comes piece by piece, and the API uses handbook_reader', checkAnswer);
test('handbook_reader cannot change the handbook', checkReaderRights);
test('no container of ours runs as root', checkUsers);
// The last one: it stops the backend.
test('an open answer is finished when the backend is asked to stop', checkStop);
