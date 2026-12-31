// Sends a request to a backend and keeps only what contract/openapi.yaml promises.
import { z } from 'zod';

const REQUEST_TIMEOUT_MS = 20_000;
const EVENT_STREAM = 'text/event-stream';
const REQUEST_ID_PATTERN = /^[0-9A-Za-z-]{1,64}$/;
const EVENT_PATTERN = /^event: (?<name>[a-z]+)\ndata: (?<content>.+)$/;

const tokenSchema = z.strictObject({ text: z.string().min(1) });

export type ApiRequest = {
  method: 'GET' | 'POST';
  path: string;
  contentType?: string;
  /** Written as text: some cases are not valid JSON. */
  body?: string;
};

type SendOptions = {
  baseUrl: string;
  request: ApiRequest;
};

const parseEvent = (eventText: string) => {
  const { name, content } = EVENT_PATTERN.exec(eventText)?.groups ?? {};

  if (!name || !content) {
    const message = `Not an event of the contract: ${JSON.stringify(eventText)}`;

    throw new Error(message);
  }

  return { name, content: JSON.parse(content) as unknown };
};

/**
 * The text is joined, because a backend may cut it into other pieces; a comment (a line with a colon) carries nothing.
 * Everything before the last event must be a `token`.
 */
const readEventStream = (streamText: string) => {
  const eventTexts = streamText.split('\n\n').filter((part) => part !== '' && !part.startsWith(':'));
  const events = eventTexts.map((eventText) => parseEvent(eventText));
  const tokens = events.slice(0, -1);
  const pieces = tokens.map(({ content }) => tokenSchema.parse(content).text);

  return {
    tokenEventNames: [...new Set(tokens.map(({ name }) => name))],
    text: pieces.join(''),
    lastEvent: events.at(-1)
  };
};

/** Every answer must have it; the ids themselves differ, so they are not a part of the compared answer. */
const checkRequestId = (response: Response) => {
  const requestId = response.headers.get('x-request-id') ?? '';

  if (!REQUEST_ID_PATTERN.test(requestId)) {
    const message = `X-Request-Id of ${response.url} is not as in the contract: ${JSON.stringify(requestId)}`;

    throw new Error(message);
  }
};

export const sendRequest = async ({ baseUrl, request }: SendOptions) => {
  const { method, path, contentType, body } = request;
  const url = new URL(path, baseUrl);
  const response = await fetch(url, {
    method,
    headers: contentType ? { 'Content-Type': contentType } : {},
    body: body ?? null,
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS)
  });

  checkRequestId(response);

  const responseText = await response.text();
  // Without the charset: for JSON it is always UTF-8, and only one backend writes it.
  const [mediaType] = (response.headers.get('content-type') ?? '').split(';');
  const responseBody: unknown =
    mediaType === EVENT_STREAM ? readEventStream(responseText) : (JSON.parse(responseText) as unknown);

  return { status: response.status, mediaType, body: responseBody };
};
