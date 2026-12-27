// Test helper: a local HTTP server that plays the part of Gemini or Ollama.
import { once } from 'node:events';
import { createServer, type IncomingHttpHeaders, type IncomingMessage, type ServerResponse } from 'node:http';
import type { AddressInfo } from 'node:net';
import { text } from 'node:stream/consumers';

export type PreparedAnswer = {
  status: number;
  body: string;
};

type ReceivedRequest = {
  url: string | undefined;
  headers: IncomingHttpHeaders;
  body: unknown;
};

/** Gives the prepared answers one by one; when they run out, it never answers (for timeouts and cancelling). */
export const startTestServer = async (answers: PreparedAnswer[]) => {
  const requests: ReceivedRequest[] = [];

  const handleRequest = async (request: IncomingMessage, response: ServerResponse) => {
    const requestText = await text(request);
    const body: unknown = JSON.parse(requestText);
    const answer = answers[requests.length];

    requests.push({ url: request.url, headers: request.headers, body });

    if (answer) {
      response.writeHead(answer.status, { 'Content-Type': 'application/json' });
      response.end(answer.body);
    }
  };

  const server = createServer((request, response) => {
    void handleRequest(request, response);
  });

  server.listen(0, '127.0.0.1');
  await once(server, 'listening');

  const { port } = server.address() as AddressInfo;

  const close = async () => {
    server.closeAllConnections();
    server.close();
    await once(server, 'close');
  };

  return { url: `http://127.0.0.1:${String(port)}`, requests, close };
};

export type TestServer = Awaited<ReturnType<typeof startTestServer>>;
