import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import type { AskStatus } from '@/ui/hooks/api/useAskQuestion';

import { AnswerPanel } from './AnswerPanel';

const ANSWER = 'The manager of the week.';
const FINAL_STATUSES: AskStatus[] = ['done', 'stopped', 'failed'];

const createPanel = (status: AskStatus) => {
  const errorMessage = status === 'failed' ? 'The connection broke off.' : null;

  return (
    <AnswerPanel
      status={status}
      answer={ANSWER}
      outcome={null}
      errorMessage={errorMessage}
      onRetry={vi.fn()}
      onFieldFocus={vi.fn()}
    />
  );
};

const isHiddenFromScreenReader = () => {
  return screen.getByText(ANSWER).closest('[aria-hidden="true"]') !== null;
};

describe('AnswerPanel', () => {
  it.each(FINAL_STATUSES)('gives the text to a screen reader only after the writing ends: %s', (finalStatus) => {
    const streamingPanel = createPanel('streaming');
    const finalPanel = createPanel(finalStatus);

    const { rerender } = render(streamingPanel);

    expect(isHiddenFromScreenReader()).toBe(true);

    rerender(finalPanel);

    expect(isHiddenFromScreenReader()).toBe(false);
  });

  it('never marks the answer as busy: Chrome would not announce it', () => {
    const streamingPanel = createPanel('streaming');

    render(streamingPanel);

    const answer = screen.getByTestId('answer');

    expect(answer.getAttribute('aria-live')).toBe('polite');
    expect(answer.hasAttribute('aria-busy')).toBe(false);
  });
});
