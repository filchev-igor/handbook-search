import { render, screen } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import { QUESTION_MAX_LENGTH } from '@/ui/constants';

import { QuestionForm } from './QuestionForm';

const renderForm = () => {
  const handleAsk = vi.fn<(question: string) => void>();
  const handleStop = vi.fn();

  render(<QuestionForm isInProgress={false} onAsk={handleAsk} onStop={handleStop} />);

  return {
    handleAsk,
    questionBox: screen.getByRole('textbox', { name: 'Your question' }),
    askButton: screen.getByRole<HTMLButtonElement>('button', { name: 'Ask' })
  };
};

describe('QuestionForm', () => {
  it('sends with Enter without the spaces at both ends, and adds a line with Shift+Enter', async () => {
    const { handleAsk, questionBox } = renderForm();

    await userEvent.type(questionBox, ' One{Shift>}{Enter}{/Shift}two {Enter}');

    expect(handleAsk.mock.calls).toEqual([['One\ntwo']]);
  });

  it('refuses a question of spaces only, also with Enter', async () => {
    const { handleAsk, questionBox, askButton } = renderForm();

    await userEvent.type(questionBox, '  {Enter}');

    expect(askButton.disabled).toBe(true);
    expect(handleAsk).not.toHaveBeenCalled();
  });

  it('accepts the longest question, refuses one more character and shows the count', async () => {
    const longestQuestion = 'a'.repeat(QUESTION_MAX_LENGTH);
    const { handleAsk, questionBox, askButton } = renderForm();

    await userEvent.click(questionBox);
    await userEvent.paste(longestQuestion);
    expect(askButton.disabled).toBe(false);

    await userEvent.paste('b');
    await userEvent.keyboard('{Enter}');

    expect(askButton.disabled).toBe(true);
    expect(screen.getByText(/501 of 500 characters/)).toBeDefined();
    expect(handleAsk).not.toHaveBeenCalled();
  });

  it('counts an emoji as one character', async () => {
    const longestQuestion = '😀'.repeat(QUESTION_MAX_LENGTH);
    const { questionBox, askButton } = renderForm();

    await userEvent.click(questionBox);
    await userEvent.paste(longestQuestion);

    expect(askButton.disabled).toBe(false);
    expect(screen.getByText(/500 of 500 characters/)).toBeDefined();
  });
});
