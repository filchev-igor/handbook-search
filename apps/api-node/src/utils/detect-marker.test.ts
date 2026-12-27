import { describe, expect, it } from 'vitest';

import { detectMarker } from './detect-marker';

describe('detectMarker', () => {
  it.each([
    ['', 'possible'],
    ['  \n', 'possible'],
    ['NO', 'possible'],
    ['NOT_COVER', 'possible'],
    ['NOT_COVERED', 'found'],
    ['NOT_COVERED.', 'found'],
    ['**NOT_COVERED**', 'found'],
    ['`NOT', 'possible'],
    ['Not covered', 'absent'],
    ['NOTE: call the manager', 'absent'],
    ['The answer is NOT_COVERED', 'absent']
  ])('reads "%s" as %s', (text, state) => {
    expect(detectMarker({ text, marker: 'NOT_COVERED' })).toBe(state);
  });
});
