import { fireEvent, render, screen } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import { QUESTION_MAX_LENGTH } from '@/ui/constants';
import { useQuestionField } from '@/ui/hooks/useQuestionField';

import { QuestionForm } from './QuestionForm';

const FormWithText = ({ onAsk }: { onAsk: (question: string) => void }) => {
  const { fieldReference, text, handleTextChange } = useQuestionField();

  return (
    <QuestionForm
      fieldReference={fieldReference}
      text={text}
      buttonState="ready"
      onTextChange={handleTextChange}
      onAsk={onAsk}
      onStop={vi.fn()}
    />
  );
};

const renderForm = () => {
  const handleAsk = vi.fn<(question: string) => void>();

  render(<FormWithText onAsk={handleAsk} />);

  return {
    handleAsk,
    questionBox: screen.getByRole('textbox', { name: 'Ask the Support handbook' }),
    askButton: screen.getByRole<HTMLButtonElement>('button', { name: 'Ask' })
  };
};

describe('QuestionForm', () => {
  it('sends with Enter without the spaces at both ends, and adds a line with Shift+Enter', async () => {
    const { handleAsk, questionBox } = renderForm();

    await userEvent.type(questionBox, ' One{Shift>}{Enter}{/Shift}two {Enter}');

    expect(handleAsk.mock.calls).toEqual([['One\ntwo']]);
  });

  it('sends once while Enter is held', async () => {
    const { handleAsk, questionBox } = renderForm();

    await userEvent.type(questionBox, 'One');
    fireEvent.keyDown(questionBox, { key: 'Enter' });
    fireEvent.keyDown(questionBox, { key: 'Enter', repeat: true });

    expect(handleAsk).toHaveBeenCalledTimes(1);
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
    expect(screen.getByText('501 of 500')).toBeDefined();
    expect(handleAsk).not.toHaveBeenCalled();
  });

  it('shows the count from 450 characters, in the colour of an error only over the limit', async () => {
    const { questionBox } = renderForm();

    await userEvent.click(questionBox);
    await userEvent.paste('a'.repeat(449));
    expect(screen.queryByText(/of 500/)).toBeNull();

    await userEvent.paste('b');
    expect(screen.getByText('450 of 500').className).not.toContain('text-error');

    await userEvent.paste('c'.repeat(51));
    expect(screen.getByText('501 of 500').className).toContain('text-error');
  });

  it('counts an emoji as one character', async () => {
    const longestQuestion = '😀'.repeat(QUESTION_MAX_LENGTH);
    const { questionBox, askButton } = renderForm();

    await userEvent.click(questionBox);
    await userEvent.paste(longestQuestion);

    expect(askButton.disabled).toBe(false);
    expect(screen.getByText('500 of 500')).toBeDefined();
  });
});
