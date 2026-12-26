import { createReadStream } from 'node:fs';

import { PageParseError } from '@/utils/parse-page';

// The largest handbook pages are far below this; a bigger file is a mistake, not a page.
const MAX_FILE_CHARACTERS = 5_000_000;

/**
 * Reads one text file through a stream, so a file above the limit is refused after the limit, not after it filled the
 * memory. With `encoding` the stream never cuts a multi-byte character in two at the border of its parts.
 */
export const readTextFile = async (filePath: string) => {
  const stream: AsyncIterable<string> = createReadStream(filePath, { encoding: 'utf8' });
  let text = '';

  for await (const part of stream) {
    text += part;

    // Leaving the loop with an error also closes the file.
    if (text.length > MAX_FILE_CHARACTERS) {
      throw new PageParseError('The file is too large for a page');
    }
  }

  return text;
};
