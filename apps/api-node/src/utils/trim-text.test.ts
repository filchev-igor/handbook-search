import { describe, expect, it } from 'vitest';

import { trimText } from './trim-text';

const LAST_CODE_POINT = 0x10_ff_ff;
const FIRST_SURROGATE = 0xd8_00;
const LAST_SURROGATE = 0xdf_ff;

// Made by Laravel 13.49 itself: every character that `Str::trim` turns into an empty text.
const LARAVEL_CHARACTERS = `0000 0009 000A 000B 000C 000D 0020 0085 00A0 00AD 034F 061C 115F 1160 1680 17B4 17B5 180E
  2000 2001 2002 2003 2004 2005 2006 2007 2008 2009 200A 200B 200C 200D 200E 200F 2028 2029 202F 205F 2060 2061 2062 2063
  2064 2065 206A 206B 206C 206D 206E 206F 2800 3000 3164 FEFF FFA0 1D159 1D173 1D174 1D175 1D176 1D177 1D178 1D179 1D17A
  E0020`.split(/\s+/);

const isTrimmed = (codePoint: number) => {
  const isSurrogate = codePoint >= FIRST_SURROGATE && codePoint <= LAST_SURROGATE;

  return !isSurrogate && trimText(String.fromCodePoint(codePoint)) === '';
};

describe('trimText', () => {
  it('removes the same characters as Laravel, and no other', () => {
    const codePoints = Array.from({ length: LAST_CODE_POINT + 1 }, (_value, i) => i).filter((i) => isTrimmed(i));

    expect(codePoints).toEqual(LARAVEL_CHARACTERS.map((code) => Number.parseInt(code, 16)));
  });

  it('removes them from both ends and keeps them inside', () => {
    // The family is three emoji held together by zero-width joiners.
    expect(trimText('\u200B \u2060Who is\u200B on call? 👨‍👩‍👧\uFEFF\n')).toBe('Who is\u200B on call? 👨‍👩‍👧');
  });

  it('stays fast with a long row of spaces inside a text', () => {
    const text = `a${' '.repeat(1_000_000)}b`;
    const startedAt = performance.now();

    const trimmedText = trimText(text);
    const elapsedMs = performance.now() - startedAt;

    expect(trimmedText).toBe(text);
    // It takes some milliseconds; a search that starts again from every space would take minutes.
    expect(elapsedMs).toBeLessThan(2_000);
  });
});
