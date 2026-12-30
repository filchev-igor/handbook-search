// What the tests of the page share: the page itself and the steps of a person who asks.
import { render, screen } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';

import { Providers } from '@/ui/testUtils';

import { AskPage } from './AskPage';

export const QUESTION = 'Who is on call?';
export const SOURCE = { title: 'On-Call Guide', url: 'https://handbook.gitlab.com/handbook/support/on-call/' };
export const COVERED_OUTCOME = { isCovered: true, isCutOff: false, sources: [SOURCE] };
export const REFUSED_OUTCOME = { isCovered: false, isCutOff: false, sources: [] };

export const renderPage = () => {
  return render(
    <Providers>
      <AskPage />
    </Providers>
  );
};

export const findQuestionBox = () => {
  return screen.getByRole<HTMLTextAreaElement>('textbox', { name: 'Ask the Support handbook' });
};

/** The status is on the page twice: for a screen reader and for the eye. */
export const waitForStatus = async (text: string | RegExp) => {
  await screen.findByText(text, { selector: '[role="status"]' });
};

export const askQuestion = async (question = QUESTION) => {
  const user = userEvent.setup();
  const questionBox = findQuestionBox();

  await user.clear(questionBox);
  await user.type(questionBox, question);
  await user.click(screen.getByRole('button', { name: 'Ask' }));

  return user;
};
