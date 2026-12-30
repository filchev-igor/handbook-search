import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { AskDoneEvent } from '@/ui/api/contract';

import { useDoneNotice } from './useDoneNotice';

const createOutcome = (): AskDoneEvent => {
  return { type: 'done', isCovered: true, isCutOff: false, sources: [] };
};

const renderNotice = () => {
  const initialProps: AskDoneEvent | null = null;

  return renderHook<boolean, AskDoneEvent | null>(useDoneNotice, { initialProps });
};

const waitFor = (time: number) => {
  act(() => {
    vi.advanceTimersByTime(time);
  });
};

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  vi.useRealTimers();
});

describe('useDoneNotice', () => {
  it('shows the notice for 1.4 seconds after each answer', () => {
    const { result, rerender } = renderNotice();

    expect(result.current).toBe(false);

    rerender(createOutcome());
    waitFor(1_399);
    expect(result.current).toBe(true);
    waitFor(1);
    expect(result.current).toBe(false);

    rerender(null);
    rerender(createOutcome());
    expect(result.current).toBe(true);
  });

  it('drops the notice when a new question starts', () => {
    const { result, rerender } = renderNotice();

    rerender(createOutcome());
    rerender(null);

    expect(result.current).toBe(false);
  });
});
