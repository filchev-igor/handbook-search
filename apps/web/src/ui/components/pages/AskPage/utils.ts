import type { AskDoneEvent } from '@/ui/api/contract';
import type { AskStatus } from '@/ui/hooks/api/useAskQuestion';

type StatusTextOptions = {
  status: AskStatus;
  outcome: AskDoneEvent | null;
};

const getDoneText = ({ isCovered, isCutOff }: AskDoneEvent) => {
  if (!isCovered) {
    return "The handbook doesn't cover this question. Try to ask it in other words.";
  }

  if (isCutOff) {
    return 'The answer was too long, so its end is missing. The sources below have the rest.';
  }

  return 'Done. An answer can be wrong: check it in the sources.';
};

/** What is happening now, in words for the person who asked. A failure has its own message, so it gives no text. */
export const getStatusText = ({ status, outcome }: StatusTextOptions) => {
  if (status === 'searching') {
    return 'Searching the handbook…';
  }

  if (status === 'streaming') {
    return 'Writing the answer…';
  }

  if (status === 'stopped') {
    return 'Stopped.';
  }

  if (!outcome) {
    return '';
  }

  return getDoneText(outcome);
};
