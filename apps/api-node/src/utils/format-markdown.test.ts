import { describe, expect, it } from 'vitest';

import { formatNumberedTable } from './format-markdown';

describe('formatNumberedTable', () => {
  it('keeps a text with line breaks and "|" inside one cell', () => {
    const rows = [['- one\n- two', 'a|b']];

    expect(formatNumberedTable({ header: ['Answer', 'Claim'], rows })).toEqual([
      '| # | Answer | Claim |',
      '| --- | --- | --- |',
      String.raw`| 1 | - one - two | a\|b |`
    ]);
  });
});
