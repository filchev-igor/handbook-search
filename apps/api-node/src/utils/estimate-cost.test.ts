import { describe, expect, it } from 'vitest';

import { estimateCost } from './estimate-cost';

const PRICE = { usdPerMillionInputTokens: 0.3, usdPerMillionOutputTokens: 2.5 };

describe('estimateCost', () => {
  it('gives the price without the tail of the float calculation', () => {
    // Without the rounding: 0.0005770999999999999.
    expect(estimateCost({ usage: { inputTokens: 1_257, outputTokens: 80 }, price: PRICE })).toBe(0.0005771);
  });

  it.each([
    { inputTokens: null, outputTokens: 80 },
    { inputTokens: 1_257, outputTokens: null }
  ])('gives null when the provider did not count the tokens: %o', (usage) => {
    expect(estimateCost({ usage, price: PRICE })).toBeNull();
  });
});
