import { describe, expect, it } from 'vitest';

import { decodeEntities } from './decode-entities';

describe('decodeEntities', () => {
  it.each([
    ['Enterprise Technology &amp; AI', 'Enterprise Technology & AI'],
    ['24&nbsp;hours &mdash; &lt;b&gt;', '24 hours — <b>'],
    ['it&#39;s &#x5c; &#X5C; &#128101;', "it's \\ \\ 👥"],
    ['no entity: a & b; AT&T', 'no entity: a & b; AT&T'],
    ['&unknown; stays', '&unknown; stays']
  ])('%s → %s', (text, decodedText) => {
    expect(decodeEntities(text)).toBe(decodedText);
  });

  it('decodes once, so an escaped entity stays readable', () => {
    expect(decodeEntities('&amp;lt;')).toBe('&lt;');
  });

  it('leaves inline code as it is written', () => {
    expect(decodeEntities('Write `&amp;` for &amp;')).toBe('Write `&amp;` for &');
  });

  it.each(['&#0;', '&#xD800;', '&#x110000;', '&#99999999999;'])('replaces %s, which is not a character', (entity) => {
    expect(decodeEntities(entity)).toBe('\uFFFD');
  });
});
