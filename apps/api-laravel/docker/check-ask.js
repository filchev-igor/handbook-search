// `node --test apps/api-laravel/docker/check-ask.js`: the stream of /api/ask through the real Nginx and PHP-FPM. PHPUnit sees
// neither the buffers between them nor a client that leaves. It needs the backend with fake providers and the test
// database, so it costs nothing (README.md); it adds one page there and removes it at the end.
/* global TextDecoder */
import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { setTimeout as sleep } from 'node:timers/promises';

import {
  askQuestion,
  DELETE_PAGE_SQL,
  LOG_POLL_MS,
  readLogSince,
  REPLACE_PAGE_SQL,
  runSql,
  SHORT_QUESTION
} from './laravel-stack.js';
import { checkLeaving, checkSilentLeaving, checkStop } from './stop-checks.js';

// The fake model writes a piece of this answer every 150 ms.
const LONG_QUESTION = 'Who is on call for an expense?';
// Five pieces of text and the end, 150 ms apart: a buffer on the way would join them into one.
const MIN_PIECES = 5;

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
