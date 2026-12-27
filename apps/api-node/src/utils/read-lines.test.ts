import { describe, expect, it } from 'vitest';

import { collectValues } from './collect-values';
import { readEventData, readLines } from './read-lines';

const createByteStream = async function* (parts: Uint8Array[]) {
  for (const part of parts) {
    yield await Promise.resolve(part);
  }
};

const splitText = (parts: string[]) => {
  const encoder = new TextEncoder();
  const byteParts = parts.map((part) => encoder.encode(part));

  return readLines(createByteStream(byteParts));
};

const readEvents = (parts: string[]) => {
  const lines = splitText(parts);

  return collectValues(readEventData(lines));
};

describe('readLines', () => {
  it('joins a line that arrived in several parts', async () => {
    const lines = splitText(['{"a"', ':1}\n{"b":', '2}\n']);

    await expect(collectValues(lines)).resolves.toEqual(['{"a":1}', '{"b":2}']);
  });

  it('keeps a letter whose bytes were cut in the middle', async () => {
    const bytes = new TextEncoder().encode('ž\n');
    const lines = readLines(createByteStream([bytes.slice(0, 1), bytes.slice(1)]));

    await expect(collectValues(lines)).resolves.toEqual(['ž']);
  });

  it('gives the last line without a line break', async () => {
    const lines = splitText(['one\ntwo']);

    await expect(collectValues(lines)).resolves.toEqual(['one', 'two']);
  });
});

describe('readEventData', () => {
  it('gives the data of every event and skips names and comments', async () => {
    const events = await readEvents(['event: a\ndata: {"n":1}\n\n: ping\n\n', 'data:{"n":2}\n\n']);

    expect(events).toEqual(['{"n":1}', '{"n":2}']);
  });

  it('joins several data lines of one event', async () => {
    await expect(readEvents(['data: one\ndata: two\n\n'])).resolves.toEqual(['one\ntwo']);
  });

  it('understands Windows line ends, also when a part ends between the two characters', async () => {
    await expect(readEvents(['data: one\r', '\n\r\ndata: two\r\n\r\n'])).resolves.toEqual(['one', 'two']);
  });

  it('drops an event that was cut before its end', async () => {
    await expect(readEvents(['data: one\n\ndata: tw'])).resolves.toEqual(['one']);
  });
});
