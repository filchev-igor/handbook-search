import { CheckIcon } from '@/ui/components/shared/CheckIcon';
import { Spinner } from '@/ui/components/shared/Spinner';
import type { AskStatus } from '@/ui/hooks/api/useAskQuestion';

import { SEARCHING_TEXT, WRITING_TEXT } from './constants';

/** For the eye only: a screen reader gets the same words from the status text of AnswerPanel. */
export const AnswerSteps = ({ status }: { status: AskStatus }) => {
  const isSearching = status === 'searching';
  const isWriting = status === 'streaming';

  if (!isSearching && !isWriting) {
    return null;
  }

  return (
    <ul aria-hidden="true" className="mt-6 flex flex-wrap gap-x-6 gap-y-2 text-sm">
      <li className="flex items-center gap-2">
        {isSearching ? <Spinner /> : <CheckIcon />}
        {SEARCHING_TEXT}
      </li>
      {isWriting && (
        <li className="flex items-center gap-2">
          <Spinner />
          {WRITING_TEXT}
        </li>
      )}
    </ul>
  );
};
