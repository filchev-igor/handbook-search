import { Header } from '@/ui/components/Header/Header';
import { useAskQuestion } from '@/ui/hooks/api/useAskQuestion';
import { useDoneNotice } from '@/ui/hooks/useDoneNotice';

import { AnswerPanel } from './AnswerPanel';
import { AnswerSteps } from './AnswerSteps';
import { AnswerText } from './AnswerText/AnswerText';
import { QuestionForm } from './QuestionForm';
import { getButtonState } from './utils';

export const AskPage = () => {
  const { status, answer, outcome, errorMessage, handleQuestionAsk, handleQuestionRetry, handleAnswerStop } =
    useAskQuestion();
  const isDoneShown = useDoneNotice(outcome);

  const buttonState = getButtonState({ status, isDoneShown });

  return (
    <>
      <Header />
      <main className="mx-auto max-w-2xl px-4 py-8">
        <QuestionForm buttonState={buttonState} onAsk={handleQuestionAsk} onStop={handleAnswerStop} />
        <AnswerSteps status={status} />
        <AnswerPanel status={status} outcome={outcome} errorMessage={errorMessage} onRetry={handleQuestionRetry}>
          <AnswerText text={answer} />
        </AnswerPanel>
      </main>
    </>
  );
};
