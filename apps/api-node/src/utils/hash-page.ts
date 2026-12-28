import { createHash } from 'node:crypto';

import { CHUNK_SIZE_TOKENS, CHUNKING_VERSION } from './chunk-page';
import type { Page } from './parse-page';

type HashOptions = {
  page: Page;
  chunkSizeTokens?: number | undefined;
};

/**
 * The fingerprint of everything that decides the chunks of a page: its title, its text with the included files, the
 * chunk size and the version of the rules. Equal hash means the stored page is up to date.
 */
export const hashPage = ({ page, chunkSizeTokens = CHUNK_SIZE_TOKENS }: HashOptions) => {
  // JSON keeps the borders between the parts: "ab" + "c" and "a" + "bc" give different texts.
  const hashSource = JSON.stringify([CHUNKING_VERSION, chunkSizeTokens, page.title, page.body]);

  return createHash('sha256').update(hashSource).digest('hex');
};
