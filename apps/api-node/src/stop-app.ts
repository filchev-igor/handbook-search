import type { buildApp } from '@/app';

// Docker kills a container 10 s after it asked it to stop, so the open answers get less. An answer takes 1 to 2 s with
// Gemini.
const STOP_TIMEOUT_MS = 8_000;
const IDLE_CHECK_INTERVAL_MS = 100;

type StopOptions = {
  app: ReturnType<typeof buildApp>;
  timeoutMs?: number;
};

/**
 * Takes no new requests and lets the open ones finish, but not longer than the limit: then their connections are closed.
 * For the route that is a client that left, so the call of the model stops too, and the page offers Retry.
 */
export const stopApp = async ({ app, timeoutMs = STOP_TIMEOUT_MS }: StopOptions) => {
  const handleTimeout = () => {
    app.log.warn({ timeoutMs }, 'open requests did not finish in time, closing their connections');
    app.server.closeAllConnections();
  };

  // A client keeps its connection for the next request (keep-alive), also after its last answer. Node closes the idle ones
  // only once, when the stop begins; without this every stop with an open answer would last until the limit.
  const closeIdleConnections = () => {
    app.server.closeIdleConnections();
  };

  const timer = setTimeout(handleTimeout, timeoutMs);
  const idleCheck = setInterval(closeIdleConnections, IDLE_CHECK_INTERVAL_MS);

  try {
    await app.close();
  } finally {
    clearTimeout(timer);
    clearInterval(idleCheck);
  }
};
