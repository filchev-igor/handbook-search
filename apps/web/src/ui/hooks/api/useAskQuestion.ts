import { useMutation } from '@tanstack/react-query';
import { useEffect, useState } from 'react';

import { AskError, BROKEN_OFF_MESSAGE } from '@/ui/api/askError';
import { askHandbook, type AskOptions } from '@/ui/api/askHandbook';
import type { AskDoneEvent } from '@/ui/api/contract';

export type AskStatus = 'idle' | 'searching' | 'streaming' | 'done' | 'stopped' | 'failed';

type AskProgress = {
  mutationStatus: 'idle' | 'pending' | 'success' | 'error';
  error: Error | null;
  answer: string;
};

type AskQuestion = {
  status: AskStatus;
  /** The text received so far; it stays after a stop or a failure. */
  answer: string;
  outcome: AskDoneEvent | null;
  errorMessage: string | null;
  handleQuestionAsk: (question: string) => void;
  handleQuestionRetry: () => void;
  handleAnswerStop: () => void;
};

const findStatus = ({ mutationStatus, error, answer }: AskProgress): AskStatus => {
  if (mutationStatus === 'pending') {
    return answer === '' ? 'searching' : 'streaming';
  }

  if (mutationStatus === 'error') {
    return error?.name === 'AbortError' ? 'stopped' : 'failed';
  }

  return mutationStatus === 'success' ? 'done' : 'idle';
};

/**
 * Asks one question at a time and collects its answer.
 * A mutation, not a query: a question costs money, and a query may be sent again by itself (for example on focus).
 */
export const useAskQuestion = (): AskQuestion => {
  const [answer, setAnswer] = useState('');
  const [controller, setController] = useState<AbortController | null>(null);

  const readAnswer = async ({ question, signal }: AskOptions) => {
    for await (const event of askHandbook({ question, signal })) {
      // A cancelled question must not write into the answer of the next one.
      signal.throwIfAborted();

      if (event.type === 'done') {
        return event;
      }

      setAnswer((currentAnswer) => currentAnswer + event.text);
    }

    throw new AskError(BROKEN_OFF_MESSAGE);
  };

  const { mutate, status: mutationStatus, data, error, variables } = useMutation({ mutationFn: readAnswer });
  const status = findStatus({ mutationStatus, error, answer });
  const errorMessage = error instanceof AskError ? error.message : BROKEN_OFF_MESSAGE;

  const handleQuestionAsk = (question: string) => {
    const nextController = new AbortController();

    // The abort goes from here to `fetch`, which closes the connection; the server then stops the model.
    controller?.abort();
    setController(nextController);
    setAnswer('');
    mutate({ question, signal: nextController.signal });
  };

  const handleQuestionRetry = () => {
    if (variables) {
      handleQuestionAsk(variables.question);
    }
  };

  const handleAnswerStop = () => {
    controller?.abort();
  };

  // The page is closed or replaced: nobody waits for the answer any more.
  useEffect(() => {
    return () => {
      controller?.abort();
    };
  }, [controller]);

  return {
    status,
    answer,
    outcome: data ?? null,
    errorMessage: status === 'failed' ? errorMessage : null,
    handleQuestionAsk,
    handleQuestionRetry,
    handleAnswerStop
  };
};
