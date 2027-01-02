// The checks of check-production.js about what Nginx alone decides: HTTPS, the Host, the security headers, the rate limit.
/* global fetch, URL */
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { get as getOverHttp } from 'node:http';
import { get as getOverHttps } from 'node:https';
import { json } from 'node:stream/consumers';

// At once: the first request and the burst of 3 for one client, the first one and the burst of 5 for all together.
const CLIENT_LIMIT = 4;
const TOTAL_LIMIT = 6;
const REFUSED_COUNT = 3;
// No provider is called: for Laravel this is /api/ask with a body that is not valid (400), for api-node an unknown route (404).
const INVALID_ASK_PATH = '/api/ask/';
const INVALID_ASK_OPTIONS = { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' };
const BACKEND_STATUSES = [400, 404];
const RATE_LIMITED = { status: 429, code: 'RATE_LIMITED', message: 'Too many questions. Try again in 20 seconds.' };

const CONTENT_SECURITY_POLICY = [
  "default-src 'none'",
  "script-src 'self'",
  "style-src 'self'",
  "img-src 'self'",
  "connect-src 'self'",
  "base-uri 'none'",
  "form-action 'none'",
  "frame-ancestors 'none'"
].join('; ');

const SECURITY_HEADERS = {
  'content-security-policy': CONTENT_SECURITY_POLICY,
  'cross-origin-opener-policy': 'same-origin',
  'cross-origin-resource-policy': 'same-origin',
  'permissions-policy': 'camera=(), geolocation=(), microphone=()',
  'referrer-policy': 'same-origin',
  'x-content-type-options': 'nosniff'
};

const sendInvalidQuestion = async (url) => {
  const response = await fetch(url, INVALID_ASK_OPTIONS);
  const errorBody = await response.json();

  return { status: response.status, headers: response.headers, errorBody };
};

const checkRefusal = async (request) => {
  const [response] = await once(request, 'response');
  const errorBody = await json(response);

  assert.equal(response.statusCode, 400);
  assert.equal(response.headers.location, undefined);
  assert.equal(errorBody.code, 'BAD_REQUEST');
};

export const createBorderChecks = (stack) => {
  const pageUrl = new URL('/', stack.baseUrl);
  const healthUrl = new URL('/api/health', stack.baseUrl);
  const missingFileUrl = new URL('/missing.json', stack.baseUrl);
  const invalidAskUrl = new URL(INVALID_ASK_PATH, stack.baseUrl);
  const httpUrl = new URL('/api/ask?from=http', stack.httpUrl);
  const httpsUrl = new URL('/api/ask?from=http', stack.baseUrl);

  // Not with `fetch`: it sends the Host of the address and drops ours without a word.
  const checkForeignHost = async () => {
    const headers = { Host: 'evil.example' };
    const httpRequest = getOverHttp(httpUrl, { headers });
    // The name for the check of the certificate; without it Node would take the one of the header Host.
    const httpsRequest = getOverHttps(healthUrl, { headers, servername: 'localhost' });

    await Promise.all([checkRefusal(httpRequest), checkRefusal(httpsRequest)]);
  };

  const checkRedirect = async () => {
    const response = await fetch(httpUrl, { redirect: 'manual' });

    await response.arrayBuffer();
    assert.equal(response.status, 307);
    assert.equal(response.headers.get('location'), httpsUrl.href);
    assert.equal(response.headers.get('strict-transport-security'), null);
  };

  /** The page, the API and an error of Nginx: an add_header in one location would drop all the headers there. */
  const checkSecurityHeaders = async () => {
    const expectedHeaders = { ...SECURITY_HEADERS, 'strict-transport-security': `max-age=${stack.hstsMaxAge}` };

    for (const url of [pageUrl, healthUrl, missingFileUrl]) {
      const response = await fetch(url);
      const headers = Object.fromEntries(response.headers);

      await response.arrayBuffer();
      assert.partialDeepStrictEqual(headers, expectedHeaders);
      assert.equal(headers['retry-after'], undefined);
    }
  };

  /** From inside the container, so for Nginx it is another client than this process; gives the statuses. */
  const sendAsAnotherClient = async (count) => {
    const url = `https://127.0.0.1:8443${INVALID_ASK_PATH}`;
    const curl = `curl -sk -o /dev/null -w '%{http_code} ' -H 'Content-Type: application/json' -d '{}' ${url}`;
    const command = `for i in $(seq ${String(count)}); do ${curl}; done`;
    const output = await stack.runCompose(['exec', '-T', stack.webService, 'sh', '-c', command]);

    return output.split(' ').map(Number);
  };

  const checkRateLimit = async (testContext) => {
    // Also when it fails, or the tests after it would get a 429.
    testContext.after(stack.resetRateLimit);

    const urls = Array.from({ length: CLIENT_LIMIT + REFUSED_COUNT }, () => invalidAskUrl);
    const responses = await Promise.all(urls.map(sendInvalidQuestion));
    const refused = responses.filter((response) => response.status === 429);

    assert.equal(refused.length, REFUSED_COUNT);
    assert.equal(refused[0].headers.get('retry-after'), '20');
    assert.equal(refused[0].headers.get('x-content-type-options'), 'nosniff');
    assert.deepEqual(refused[0].errorBody, RATE_LIMITED);

    // What the first client was refused is not counted for all: the second one still gets the rest of the common limit.
    const statuses = await sendAsAnotherClient(CLIENT_LIMIT);
    const passed = statuses.filter((status) => BACKEND_STATUSES.includes(status));
    const health = await fetch(healthUrl);
    const restOfTotal = TOTAL_LIMIT - CLIENT_LIMIT;
    const statusesMessage = `the other client got ${statuses.join(', ')}`;

    await health.arrayBuffer();
    assert.equal(passed.length, restOfTotal, statusesMessage);
    assert.equal(health.status, 200);
  };

  return { checkForeignHost, checkRedirect, checkSecurityHeaders, checkRateLimit };
};
