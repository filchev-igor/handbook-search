import { useAskQuestion } from '@/ui/hooks/api/useAskQuestion';

import { AnswerPanel } from './AnswerPanel';
import { AnswerText } from './AnswerText/AnswerText';
import { QuestionForm } from './QuestionForm';

export const AskPage = () => {
  const { status, answer, outcome, errorMessage, handleQuestionAsk, handleQuestionRetry, handleAnswerStop } =
    useAskQuestion();

  const isInProgress = status === 'searching' || status === 'streaming';

  return (
    <main className="mx-auto max-w-2xl px-4 py-8">
      <h1 className="text-2xl font-semibold">Handbook Search</h1>
      <p className="mt-2">Ask a question about the GitLab Handbook and get an answer with links to its pages.</p>
      <QuestionForm isInProgress={isInProgress} onAsk={handleQuestionAsk} onStop={handleAnswerStop} />
      <AnswerPanel status={status} outcome={outcome} errorMessage={errorMessage} onRetry={handleQuestionRetry}>
        <AnswerText text={answer} />
      </AnswerPanel>
    </main>
  );
};
