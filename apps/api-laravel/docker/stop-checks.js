// The checks of check-ask.js about the end of the work: the client leaves, or PHP is asked to stop.
/* global AbortController, TextDecoder */
import assert from 'node:assert/strict';
import { performance } from 'node:perf_hooks';
import { setTimeout as sleep } from 'node:timers/promises';

import {
  askQuestion,
  LOG_POLL_MS,
  readLogSince,
  runCommand,
  SHORT_QUESTION,
  startContainer,
  waitForBackend
} from './laravel-stack.js';

// One pause of the fake model is 150 ms: at least a part of the answer was written after the signal.
const MIN_REST_MS = 100;
const HEARTBEAT = ':\n\n';
const LEFT_LOG_LINE =
  /"client left before the end of the answer","context":\{"provider":"fake","model":"fake-llm","elapsedMs":\d+\}/;
// The fake model is silent for 30 s before this answer.
const SILENT_QUESTION = 'Who is on call after a silence?';
// It takes about 1 s; the rest is for a slow machine. Far less than the 30 s of the fake model.
const STOP_LIMIT_MS = 10_000;
const STILL_WORKING_MESSAGE = `the work went on for more than ${String(STOP_LIMIT_MS)} ms after the client had left`;
// How Nginx logs an answer (log_format in nginx.conf): the number is the bytes of its body.
const ACCESS_LOG_LINE = /"method":"POST","path":"\/api\/ask","status":200,"bodyBytes":(\d+)/g;
// A heartbeat as it goes over HTTP/1.1: its length, a line break, the text, a line break.
const HEARTBEAT_CHUNK_BYTES = `3\r\n${HEARTBEAT}\r\n`.length;

/** Leaves after the first piece of the stream and waits until the log says that the work has stopped. */
export const checkLeaving = async ({ question, firstPiece }) => {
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
export const checkSilentLeaving = async () => {
  const startedAt = await checkLeaving({ question: SILENT_QUESTION, firstPiece: HEARTBEAT });
  const accessLog = await readLogSince({ service: 'api-laravel-nginx', startedAt });
  const [, sentBytes] = [...accessLog.matchAll(ACCESS_LOG_LINE)].at(-1) ?? [];

  assert.equal(Number(sentBytes), HEARTBEAT_CHUNK_BYTES, 'Nginx went on sending after the client had left');
};

/** The signal of `docker stop`, sent directly: compose alone needs longer than this answer takes. */
export const checkStop = async () => {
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
