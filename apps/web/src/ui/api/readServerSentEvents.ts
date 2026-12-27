import { type ServerSentMessage, splitServerSentEvents } from '@/ui/utils/splitServerSentEvents';

/**
 * Reads the body of a response message by message. `EventSource` would do this for us, but it supports only GET.
 * When the caller stops early, `finally` cancels the body, which closes the connection.
 */
export const readServerSentEvents = async function* (
  body: ReadableStream<Uint8Array>
): AsyncGenerator<ServerSentMessage, void> {
  const reader = body.getReader();
  // `stream: true` below keeps the bytes of a character that was cut between two pieces.
  const decoder = new TextDecoder();
  let unreadText = '';

  try {
    let piece = await reader.read();

    while (!piece.done) {
      unreadText += decoder.decode(piece.value, { stream: true });

      const { messages, rest } = splitServerSentEvents(unreadText);

      unreadText = rest;
      yield* messages;
      piece = await reader.read();
    }
  } finally {
    await reader.cancel();
  }
};
