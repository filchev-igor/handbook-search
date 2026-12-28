import { describe, expect, it } from 'vitest';

import { hashPage } from './hash-page';

// The hash of this page in the main database (chunk size 400, rules version 2). When it changes, the next ingest
// replaces every chunk, and all vectors have to be paid for again: change it only on purpose.
const STORED_HASH = '2230938e1de0b1ee873f34cb370f69ef7c6bec0edfea87db33acaa171784ad47';

describe('hashPage', () => {
  it('gives the same SHA-256 for the same page, also after a change of the code', () => {
    expect(hashPage({ page: { title: 'Support', body: 'Text' } })).toBe(STORED_HASH);
  });

  it('changes with the title, the body and the chunk size', () => {
    const hashes = [
      hashPage({ page: { title: 'Support', body: 'Text' } }),
      hashPage({ page: { title: 'Support', body: 'Text.' } }),
      hashPage({ page: { title: 'Help', body: 'Text' } }),
      // The same letters with the border in another place.
      hashPage({ page: { title: 'SupportT', body: 'ext' } }),
      hashPage({ page: { title: 'Support', body: 'Text' }, chunkSizeTokens: 200 })
    ];

    expect(new Set(hashes).size).toBe(hashes.length);
  });
});
