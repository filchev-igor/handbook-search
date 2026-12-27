import { describe, expect, it } from 'vitest';

import { calculatePauseMs } from './calculate-pause';

const PACE = { textsPerMinute: 80, tokensPerMinute: 24_000 };

describe('calculatePauseMs', () => {
  it('follows the token limit when the texts are long', () => {
    expect(calculatePauseMs({ textCount: 20, tokenCount: 12_000, pace: PACE })).toBe(30_000);
  });

  it('follows the text limit when the texts are short', () => {
    expect(calculatePauseMs({ textCount: 20, tokenCount: 100, pace: PACE })).toBe(15_000);
  });
});
