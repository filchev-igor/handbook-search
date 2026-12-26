import { createHash } from 'node:crypto';

import { CHUNK_SIZE_TOKENS, CHUNKING_VERSION } from './chunk-page';
import type { Page } from './parse-page';

/**
 * The fingerprint of everything that decides the chunks of a page: its title, its text with the included files, the
 * chunk size and the version of the rules. Equal hash means the stored page is up to date.
 */
export const hashPage = ({ title, body }: Page) => {
  // JSON keeps the borders between the parts: "ab" + "c" and "a" + "bc" give different texts.
  const hashSource = JSON.stringify([CHUNKING_VERSION, CHUNK_SIZE_TOKENS, title, body]);

  return createHash('sha256').update(hashSource).digest('hex');
};
