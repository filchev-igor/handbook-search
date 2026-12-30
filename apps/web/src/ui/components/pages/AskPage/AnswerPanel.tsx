import type { ReactElement } from 'react';

import type { AskDoneEvent } from '@/ui/api/contract';
import type { AskStatus } from '@/ui/hooks/api/useAskQuestion';

import { SourceList } from './SourceList';
import { getStatusText } from './utils';

type AnswerPanelProps = {
  status: AskStatus;
  outcome: AskDoneEvent | null;
  errorMessage: string | null;
  onRetry: () => void;
  children: ReactElement;
};

export const AnswerPanel = ({ status, outcome, errorMessage, onRetry, children }: AnswerPanelProps) => {
  const statusText = getStatusText({ status, outcome });
  const sources = outcome?.sources ?? [];
  const isStreaming = status === 'streaming';
  const hasError = errorMessage !== null;
  const hasSources = sources.length > 0;

  return (
    <section className="mt-6" aria-label="Answer">
      <p role="status" className="text-sm text-gray-600">
        {statusText}
      </p>
      {/* `aria-busy` lets a screen reader wait for the whole answer instead of reading every piece. */}
      <div aria-live="polite" aria-busy={isStreaming} className="mt-2 break-words" data-testid="answer">
        {children}
      </div>
      {hasError && (
        <div role="alert" className="mt-2 rounded border border-red-700 p-3">
          <p>{errorMessage}</p>
          <button type="button" className="mt-2 rounded border border-gray-500 px-4 py-2" onClick={onRetry}>
            Retry
          </button>
        </div>
      )}
      {hasSources && <SourceList sources={sources} />}
    </section>
  );
};
