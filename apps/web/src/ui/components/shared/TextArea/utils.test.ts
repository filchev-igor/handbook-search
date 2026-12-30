import { describe, expect, it } from 'vitest';

import { getBarPath, getDraggedScrollTop, getHandlePath, getScrollHandle } from './utils';

// The groove is 200 pixels long; half of the text is visible, so the handle takes 100 of them.
const BAR_HEIGHT = 205;
const TOP_POSITION = { scrollTop: 0, scrollHeight: 410, clientHeight: BAR_HEIGHT };
const BOTTOM_POSITION = { ...TOP_POSITION, scrollTop: 205 };

describe('getScrollHandle', () => {
  it('is as long as the visible share of the text and goes from one end of the groove to the other', () => {
    expect(getScrollHandle(TOP_POSITION)).toEqual({ top: 2.5, height: 100 });
    expect(getScrollHandle(BOTTOM_POSITION)).toEqual({ top: 102.5, height: 100 });
  });

  it('stays long enough to be taken when the text is very long', () => {
    const handle = getScrollHandle({ scrollTop: 19_795, scrollHeight: 20_000, clientHeight: BAR_HEIGHT });

    expect(handle).toEqual({ top: 178.5, height: 24 });
  });

  it('stays in the groove when the browser scrolls past an end', () => {
    expect(getScrollHandle({ ...TOP_POSITION, scrollTop: -30 }).top).toBe(2.5);
    expect(getScrollHandle({ ...TOP_POSITION, scrollTop: 235 }).top).toBe(102.5);
  });
});

describe('getDraggedScrollTop', () => {
  it('scrolls the whole text when the handle goes its whole way', () => {
    expect(getDraggedScrollTop({ position: TOP_POSITION, distance: 100 })).toBe(205);
    expect(getDraggedScrollTop({ position: BOTTOM_POSITION, distance: -50 })).toBe(102.5);
  });

  it('does not move when the handle fills the groove', () => {
    const position = { scrollTop: 0, scrollHeight: 20, clientHeight: 20 };

    expect(getDraggedScrollTop({ position, distance: 10 })).toBe(0);
  });
});

describe('getHandlePath', () => {
  it('bends the outer corner only at the end where the handle is', () => {
    const topPath = getHandlePath({ top: 2.5, height: 100, barHeight: BAR_HEIGHT });
    const bottomPath = getHandlePath({ top: 102.5, height: 100, barHeight: BAR_HEIGHT });

    expect(topPath).toContain('A 5.5 11 0 0 1 9.5 13.5');
    expect(topPath).toContain('A 3 3 0 0 1 6.5 102.5');
    expect(bottomPath).toContain('A 3 3 0 0 1 9.5 105.5');
    expect(bottomPath).toContain('A 5.5 11 0 0 1 4 202.5');
  });

  it('bends halfway in the middle of the corner', () => {
    expect(getHandlePath({ top: 6.5, height: 100, barHeight: BAR_HEIGHT })).toContain('A 4.25 7 0 0 1 9.5 13.5');
  });
});

describe('getBarPath', () => {
  it('has the round corners of the frame at both ends', () => {
    expect(getBarPath(203)).toBe('M 0 0 A 12 12 0 0 1 12 12 V 191 A 12 12 0 0 1 0 203 Z');
  });
});
