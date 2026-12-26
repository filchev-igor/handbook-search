// Inline code comes first in the pattern: like the site, we show an entity inside it as it is written.
const CODE_OR_ENTITY_PATTERN = /`[^`\n]*`|&(?:#(\d+)|#x([\da-f]+)|([a-z][a-z\d]*));/gi;
const DECIMAL = 10;
const HEXADECIMAL = 16;
const LAST_CODE_POINT = 0x10_ff_ff;
// HTML shows this character for a number that is not a character.
const REPLACEMENT_CHARACTER = '\uFFFD';

// The names used in the handbook and their close relatives. An unknown name stays as it is written.
const NAMED_ENTITIES = new Map([
  ['amp', '&'],
  ['lt', '<'],
  ['gt', '>'],
  ['quot', '"'],
  ['apos', "'"],
  // A usual space: a no-break space would make "24 hours" two different texts for the search.
  ['nbsp', ' '],
  ['ndash', '–'],
  ['mdash', '—'],
  ['hellip', '…'],
  ['bull', '•'],
  ['middot', '·'],
  ['larr', '←'],
  ['rarr', '→'],
  ['ast', '*'],
  ['lpar', '('],
  ['rpar', ')'],
  ['cross', '✗'],
  ['check', '✓'],
  ['sup2', '²'],
  ['sup3', '³'],
  ['trade', '™'],
  ['copy', '©'],
  ['reg', '®'],
  ['lsquo', '‘'],
  ['rsquo', '’'],
  ['ldquo', '“'],
  ['rdquo', '”']
]);

const decodeNumber = (codePoint: number) => {
  const isSurrogate = codePoint >= 0xd8_00 && codePoint <= 0xdf_ff;

  // PostgreSQL refuses the null character, and `String.fromCodePoint` throws above the last code point.
  if (codePoint === 0 || codePoint > LAST_CODE_POINT || isSurrogate) {
    return REPLACEMENT_CHARACTER;
  }

  return String.fromCodePoint(codePoint);
};

/** Turns HTML entities into characters in one pass, so `&amp;lt;` gives the text `&lt;` and not `<`. */
export const decodeEntities = (text: string) => {
  let decodedText = '';
  let lastEnd = 0;

  for (const match of text.matchAll(CODE_OR_ENTITY_PATTERN)) {
    const [source, decimal, hexadecimal, name] = match;
    let character = source;

    if (decimal) {
      const codePoint = Number.parseInt(decimal, DECIMAL);

      character = decodeNumber(codePoint);
    } else if (hexadecimal) {
      const codePoint = Number.parseInt(hexadecimal, HEXADECIMAL);

      character = decodeNumber(codePoint);
    } else if (name) {
      character = NAMED_ENTITIES.get(name) ?? source;
    }

    decodedText += text.slice(lastEnd, match.index) + character;
    lastEnd = match.index + source.length;
  }

  return decodedText + text.slice(lastEnd);
};
