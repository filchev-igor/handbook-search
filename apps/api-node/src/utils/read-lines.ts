type ByteParts = AsyncIterable<Uint8Array>;

type Lines = AsyncIterable<string>;

const LINE_BREAK = /\r?\n/;
const SSE_DATA_FIELD = 'data:';

/**
 * Splits a stream of bytes into lines.
 * The network cuts the bytes anywhere: in the middle of a line, or of a letter that takes several bytes.
 */
export const readLines = async function* (parts: ByteParts) {
  const decoder = new TextDecoder();
  let unfinishedLine = '';

  for await (const part of parts) {
    // `stream: true` keeps the bytes of an unfinished letter until the next part.
    const text = unfinishedLine + decoder.decode(part, { stream: true });
    const lines = text.split(LINE_BREAK);

    unfinishedLine = lines.pop() ?? '';
    yield* lines;
  }

  const lastLine = unfinishedLine + decoder.decode();

  if (lastLine) {
    yield lastLine;
  }
};

/**
 * Reads Server-Sent Events: gives the data of every event.
 * An event is some lines `field: value` and ends with an empty line; several `data` lines make one text.
 */
export const readEventData = async function* (lines: Lines) {
  let dataLines: string[] = [];

  for await (const line of lines) {
    const isEventEnd = line === '';

    if (line.startsWith(SSE_DATA_FIELD)) {
      // One space after the colon belongs to the format, not to the data.
      const value = line.slice(SSE_DATA_FIELD.length).replace(/^ /, '');

      dataLines = [...dataLines, value];
    }

    if (isEventEnd && dataLines.length > 0) {
      yield dataLines.join('\n');
      dataLines = [];
    }
  }
};
