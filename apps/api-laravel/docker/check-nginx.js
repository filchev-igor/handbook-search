// `node --test apps/api-laravel/docker/check-nginx.js`: asks the running backend through Nginx, whose settings PHPUnit does
// not see. Another address: API_URL=http://127.0.0.1:<port>.
/* global fetch, URL, URLSearchParams */
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { get } from 'node:http';
import process from 'node:process';
import { json } from 'node:stream/consumers';
import { test } from 'node:test';

const API_URL = process.env.API_URL ?? 'http://127.0.0.1:8000';
const HEALTH_URL = new URL('/api/health', API_URL);
const SEARCH_URL = new URL('/api/search', API_URL);
const PROJECT_FILE_URL = new URL('/composer.json', API_URL);
// Above the limit of 1 MiB in nginx.conf.
const LARGE_BODY = 'a'.repeat(1_200_000);
const INVALID_REQUEST_MESSAGE = 'The request is not valid.';

const checkForeignOrigin = async () => {
  const response = await fetch(HEALTH_URL, { headers: { Origin: 'https://example.com' } });
  const report = await response.json();

  assert.equal(response.status, 200);
  assert.equal(response.headers.get('access-control-allow-origin'), null);
  assert.deepEqual(report, { status: 'ok', database: 'up' });
};

const checkProjectFile = async () => {
  const response = await fetch(PROJECT_FILE_URL);
  const errorBody = await response.json();

  assert.equal(response.status, 404);
  assert.deepEqual(errorBody, { status: 404, code: 'NOT_FOUND', message: 'This route does not exist.' });
};

const checkLargeBody = async () => {
  const response = await fetch(HEALTH_URL, { method: 'POST', body: LARGE_BODY });
  const errorBody = await response.json();

  assert.equal(response.status, 413);
  assert.deepEqual(errorBody, { status: 413, code: 'BAD_REQUEST', message: INVALID_REQUEST_MESSAGE });
};

// The form of another website: it needs no CORS preflight. Refused before the search, so it costs no paid call.
const checkForm = async () => {
  const response = await fetch(SEARCH_URL, { method: 'POST', body: new URLSearchParams({ query: 'on call' }) });
  const errorBody = await response.json();

  assert.equal(response.status, 415);
  assert.deepEqual(errorBody, { status: 415, code: 'BAD_REQUEST', message: INVALID_REQUEST_MESSAGE });
};

// Not with `fetch`: it sends the Host of the address and drops ours without a word.
const checkForeignHost = async () => {
  const request = get(HEALTH_URL, { headers: { Host: 'evil.example' } });
  const [response] = await once(request, 'response');
  const errorBody = await json(response);

  assert.equal(response.statusCode, 400);
  assert.deepEqual(errorBody, { status: 400, code: 'BAD_REQUEST', message: INVALID_REQUEST_MESSAGE });
};

// The id of the client is not used, and the header comes once: two would be joined with a comma.
const checkRequestId = async () => {
  const urls = [HEALTH_URL, PROJECT_FILE_URL];

  for (const url of urls) {
    const response = await fetch(url, { headers: { 'X-Request-Id': 'chosen-by-the-client' } });
    const requestId = response.headers.get('x-request-id') ?? '';

    assert.match(requestId, /^[0-9a-f]{32}$/);
  }
};

test('another website gets no permission to read the answers', checkForeignOrigin);
test('a file of the project is not given out', checkProjectFile);
test('a body above 1 MiB is refused in the error format', checkLargeBody);
test('a form is refused, only JSON is read', checkForm);
test('a foreign Host is refused', checkForeignHost);
test('every answer has one id, made by Nginx', checkRequestId);
