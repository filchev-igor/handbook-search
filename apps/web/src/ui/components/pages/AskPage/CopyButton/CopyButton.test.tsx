import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { CopyButton } from './CopyButton';

const ALMOST_NOTICE_TIME_MS = 1_999;

const stubClipboard = (writeText: (text: string) => Promise<void>) => {
  vi.stubGlobal('navigator', { clipboard: { writeText } });
};

const clickCopy = async () => {
  // The clipboard answers with a promise; `act` waits for it and for the new state.
  await act(async () => {
    fireEvent.click(screen.getByRole('button', { name: 'Copy answer' }));
    await Promise.resolve();
  });
};

const waitMs = (time: number) => {
  act(() => {
    vi.advanceTimersByTime(time);
  });
};

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe('CopyButton', () => {
  it('copies the text and says so for 2 seconds', async () => {
    const writeText = vi.fn(() => Promise.resolve());

    stubClipboard(writeText);
    render(<CopyButton text="The manager" />);
    await clickCopy();

    expect(writeText.mock.calls).toEqual([['The manager']]);
    // Twice: in the tooltip for the eye and beside the button for a screen reader.
    expect(screen.getAllByText('Copied')).toHaveLength(2);

    waitMs(ALMOST_NOTICE_TIME_MS);
    expect(screen.getAllByText('Copied')).toHaveLength(2);

    waitMs(1);
    expect(screen.queryAllByText('Copied')).toHaveLength(0);
  });

  it('tells the result to a screen reader outside the button', async () => {
    stubClipboard(() => Promise.resolve());
    render(<CopyButton text="The manager" />);
    await clickCopy();

    const announcement = screen.getByText('Copied', { selector: '[aria-live]' });

    expect(announcement.closest('button')).toBeNull();
  });

  it('says when the browser refuses to copy', async () => {
    stubClipboard(() => Promise.reject(new Error('Not allowed')));
    render(<CopyButton text="The manager" />);
    await clickCopy();

    expect(screen.getAllByText("Couldn't copy")).toHaveLength(2);
  });
});
