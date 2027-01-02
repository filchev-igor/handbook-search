import { useRef } from 'react';

import type { AskDoneEvent } from '@/ui/api/contract';
import { Card } from '@/ui/components/shared/Card';
import { LinkButton } from '@/ui/components/shared/LinkButton';
import type { AskStatus } from '@/ui/hooks/api/useAskQuestion';

import { AnswerError } from './AnswerError';
import { AnswerText } from './AnswerText/AnswerText';
import { getPlainText } from './AnswerText/utils';
import { CopyButton } from './CopyButton/CopyButton';
import { SourceList } from './SourceList';
import { getStatusText } from './utils';

type AnswerPanelProps = {
  status: AskStatus;
  answer: string;
  outcome: AskDoneEvent | null;
  errorMessage: string | null;
  onRetry: () => void;
  onFieldFocus: () => void;
};

export const AnswerPanel = ({ status, answer, outcome, errorMessage, onRetry, onFieldFocus }: AnswerPanelProps) => {
  const sectionReference = useRef<HTMLElement>(null);

  const statusText = getStatusText({ status, outcome });
  const sources = outcome?.sources ?? [];
  // While it searches, the steps under the form say so and there is nothing to put into the card yet.
  const isCardShown = status !== 'idle' && status !== 'searching';
  const isStreaming = status === 'streaming';
  const isRefused = outcome?.isCovered === false;
  // While it is being written, the steps under the form already say so.
  const cardTitle = isStreaming ? 'Answer' : statusText;
  const hasTitle = cardTitle !== '' && !isRefused;
  const hasError = errorMessage !== null;
  const hasAnswer = answer !== '';
  // Not after a failure: half an answer that looks whole in another place would mislead.
  const hasCopy = hasAnswer && !isStreaming && !hasError;
  const hasSources = sources.length > 0;
  // An error and "not covered" have their own way on.
  const hasNextQuestionLink = status === 'stopped' || outcome?.isCovered === true;
  const warning = hasSources && 'An answer can be wrong: check it in the sources.';
  // Only for the button: while the answer is written, it would be parsed a second time with every piece.
  const plainAnswer = hasCopy ? getPlainText(answer) : '';

  const handleAnswerRetry = () => {
    // Retry disappears with the error, and the focus would fall back to the top of the page.
    sectionReference.current?.focus();
    onRetry();
  };

  return (
    // -1: the focus can be put here by the code, but Tab does not stop here.
    <section ref={sectionReference} tabIndex={-1} className="mt-6" aria-label="Answer">
      {/* Always on the page: a screen reader announces a change of such a text, not a text that appears with its place. */}
      <p role="status" className="sr-only">
        {statusText}
      </p>
      <div hidden={!isCardShown}>
        <Card
          title={hasTitle && <p aria-hidden="true">{cardTitle}</p>}
          headerAction={hasCopy && <CopyButton text={plainAnswer} />}
          footer={warning}
        >
          {/* Hidden from a screen reader until the end, so it reads the whole answer once and not every piece. Not with
              `aria-busy`: Chrome drops the changes made while it is true and never announces them. */}
          <div aria-live="polite" className="wrap-break-word" data-testid="answer">
            <div aria-hidden={isStreaming}>
              <AnswerText text={answer} />
            </div>
          </div>
          {isRefused && (
            <div className="space-y-2">
              <p aria-hidden="true">{statusText}</p>
              <LinkButton label="Try other words" onClick={onFieldFocus} />
            </div>
          )}
          {hasError && (
            <div className={hasAnswer ? 'mt-4' : undefined}>
              <AnswerError message={errorMessage} onRetry={handleAnswerRetry} />
            </div>
          )}
        </Card>
      </div>
      {hasSources && <SourceList sources={sources} />}
      {hasNextQuestionLink && (
        <div className="mt-6">
          <LinkButton label="Ask another question" onClick={onFieldFocus} />
        </div>
      )}
    </section>
  );
};
