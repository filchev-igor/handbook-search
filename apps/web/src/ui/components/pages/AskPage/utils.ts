import type { AskDoneEvent } from '@/ui/api/contract';
import type { AskStatus } from '@/ui/hooks/api/useAskQuestion';
import type { ButtonState } from '@/ui/types/button';

import { SEARCHING_TEXT, WRITING_TEXT } from './constants';

type StatusTextOptions = {
  status: AskStatus;
  outcome: AskDoneEvent | null;
};

type ButtonStateOptions = {
  status: AskStatus;
  isDoneShown: boolean;
};

export const getButtonState = ({ status, isDoneShown }: ButtonStateOptions): ButtonState => {
  if (status === 'searching' || status === 'streaming') {
    return 'working';
  }

  return isDoneShown ? 'done' : 'ready';
};

const getDoneText = ({ isCovered, isCutOff }: AskDoneEvent) => {
  if (!isCovered) {
    return "The handbook doesn't cover this question. Try to ask it in other words.";
  }

  if (isCutOff) {
    return 'The answer was too long, so its end is missing. The sources below have the rest.';
  }

  return 'Done.';
};

/** What is happening now, in words for the person who asked. A failure has its own message, so it gives no text. */
export const getStatusText = ({ status, outcome }: StatusTextOptions) => {
  if (status === 'searching') {
    return SEARCHING_TEXT;
  }

  if (status === 'streaming') {
    return WRITING_TEXT;
  }

  if (status === 'stopped') {
    return 'Stopped.';
  }

  if (!outcome) {
    return '';
  }

  return getDoneText(outcome);
};
