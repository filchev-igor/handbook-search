import { describe, expect, it } from 'vitest';

import { hashPage } from './hash-page';

describe('hashPage', () => {
  it('gives the same SHA-256 for the same page', () => {
    const page = { title: 'Support', body: 'Text' };

    expect(hashPage(page)).toMatch(/^[0-9a-f]{64}$/);
    expect(hashPage({ ...page })).toBe(hashPage(page));
  });

  it('changes with the title and with the body', () => {
    const hashes = [
      hashPage({ title: 'Support', body: 'Text' }),
      hashPage({ title: 'Support', body: 'Text.' }),
      hashPage({ title: 'Help', body: 'Text' }),
      // The same letters with the border in another place.
      hashPage({ title: 'SupportT', body: 'ext' })
    ];

    expect(new Set(hashes).size).toBe(hashes.length);
  });
});
