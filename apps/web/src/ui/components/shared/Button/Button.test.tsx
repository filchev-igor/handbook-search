import { fireEvent, render, screen } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import type { SubmitEvent } from 'react';
import { describe, expect, it, vi } from 'vitest';

import type { ButtonState } from '@/ui/types/button';

import { Button } from './Button';

const renderButton = (state: ButtonState) => {
  const handleStop = vi.fn();
  const handleSubmit = vi.fn((e: SubmitEvent<HTMLFormElement>) => {
    e.preventDefault();
  });

  render(
    <form onSubmit={handleSubmit}>
      <Button state={state} label="Ask" isEnabled onStop={handleStop} />
    </form>
  );

  return { handleStop, handleSubmit, button: screen.getByRole('button') };
};

describe('Button', () => {
  it('submits the form when nothing is running, also while it says Done', async () => {
    const { handleStop, handleSubmit } = renderButton('done');

    await userEvent.click(screen.getByRole('button', { name: 'Ask' }));

    expect(handleSubmit).toHaveBeenCalledTimes(1);
    expect(handleStop).not.toHaveBeenCalled();
  });

  it('stops while it works, and does not submit the form', async () => {
    const { handleStop, handleSubmit } = renderButton('working');

    await userEvent.click(screen.getByRole('button', { name: 'Stop' }));

    expect(handleStop).toHaveBeenCalledTimes(1);
    expect(handleSubmit).not.toHaveBeenCalled();
  });

  it('takes a double click for one press', async () => {
    const { handleSubmit, button } = renderButton('ready');

    await userEvent.dblClick(button);

    expect(handleSubmit).toHaveBeenCalledTimes(1);
  });

  it('takes a held Enter for one press', () => {
    const { button } = renderButton('ready');

    // `fireEvent` returns false when the default action, here the click by the key, is prevented.
    expect(fireEvent.keyDown(button, { key: 'Enter' })).toBe(true);
    expect(fireEvent.keyDown(button, { key: 'Enter', repeat: true })).toBe(false);
  });
});
