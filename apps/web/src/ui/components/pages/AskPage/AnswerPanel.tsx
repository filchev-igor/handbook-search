import type { AskDoneEvent } from '@/ui/api/contract';
import type { AskStatus } from '@/ui/hooks/api/useAskQuestion';

import { AnswerText } from './AnswerText/AnswerText';
import { SourceList } from './SourceList';
import { getStatusText } from './utils';

type AnswerPanelProps = {
  status: AskStatus;
  answer: string;
  outcome: AskDoneEvent | null;
  errorMessage: string | null;
  onRetry: () => void;
};

export const AnswerPanel = ({ status, answer, outcome, errorMessage, onRetry }: AnswerPanelProps) => {
  const statusText = getStatusText({ status, outcome });
  const sources = outcome?.sources ?? [];

  return (
    <section className="mt-6" aria-label="Answer">
      <p role="status" className="text-sm text-gray-600">
        {statusText}
      </p>
      {/* `aria-busy` lets a screen reader wait for the whole answer instead of reading every piece. */}
      <div aria-live="polite" aria-busy={status === 'streaming'} className="mt-2 break-words" data-testid="answer">
        <AnswerText text={answer} />
      </div>
      {errorMessage !== null && (
        <div role="alert" className="mt-2 rounded border border-red-700 p-3">
          <p>{errorMessage}</p>
          <button type="button" className="mt-2 rounded border border-gray-500 px-4 py-2" onClick={onRetry}>
            Retry
          </button>
        </div>
      )}
      {sources.length > 0 && <SourceList sources={sources} />}
    </section>
  );
};
