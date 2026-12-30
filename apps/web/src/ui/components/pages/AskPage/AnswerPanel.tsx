import type { ReactElement } from 'react';

import type { AskDoneEvent } from '@/ui/api/contract';
import { Card } from '@/ui/components/shared/Card';
import { LinkButton } from '@/ui/components/shared/LinkButton';
import type { AskStatus } from '@/ui/hooks/api/useAskQuestion';

import { SourceList } from './SourceList';
import { getStatusText } from './utils';

type AnswerPanelProps = {
  status: AskStatus;
  outcome: AskDoneEvent | null;
  errorMessage: string | null;
  onRetry: () => void;
  onFieldFocus: () => void;
  children: ReactElement;
};

export const AnswerPanel = ({ status, outcome, errorMessage, onRetry, onFieldFocus, children }: AnswerPanelProps) => {
  const statusText = getStatusText({ status, outcome });
  const sources = outcome?.sources ?? [];
  // While it searches, the steps under the form say so and there is nothing to put into the card yet.
  const isCardShown = status !== 'idle' && status !== 'searching';
  const isStreaming = status === 'streaming';
  const hasError = errorMessage !== null;
  const hasSources = sources.length > 0;
  // An error and "not covered" have their own way on.
  const isAnswerEnded = status === 'stopped' || outcome?.isCovered === true;
  const warning = hasSources && 'An answer can be wrong: check it in the sources.';

  return (
    <section className="mt-6" aria-label="Answer">
      {/* Always on the page: a screen reader announces a change of such a text, not a text that appears with its place. */}
      <p role="status" className="sr-only">
        {statusText}
      </p>
      <div hidden={!isCardShown}>
        <Card title={statusText && <p aria-hidden="true">{statusText}</p>} footer={warning}>
          {/* `aria-busy` lets a screen reader wait for the whole answer instead of reading every piece. */}
          <div aria-live="polite" aria-busy={isStreaming} className="wrap-break-word" data-testid="answer">
            {children}
          </div>
          {hasError && (
            <div role="alert" className="text-error">
              <p>{errorMessage}</p>
              <div className="mt-2">
                <LinkButton label="Retry" onClick={onRetry} />
              </div>
            </div>
          )}
        </Card>
      </div>
      {hasSources && <SourceList sources={sources} />}
      {isAnswerEnded && (
        <div className="mt-6">
          <LinkButton label="Ask another question" onClick={onFieldFocus} />
        </div>
      )}
    </section>
  );
};
