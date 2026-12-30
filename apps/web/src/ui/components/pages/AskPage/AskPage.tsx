import { Header } from '@/ui/components/Header/Header';
import { useAskQuestion } from '@/ui/hooks/api/useAskQuestion';
import { useDoneNotice } from '@/ui/hooks/useDoneNotice';
import { useQuestionField } from '@/ui/hooks/useQuestionField';

import { AnswerPanel } from './AnswerPanel';
import { AnswerSteps } from './AnswerSteps';
import { AnswerText } from './AnswerText/AnswerText';
import { ExampleQuestions } from './ExampleQuestions';
import { QuestionForm } from './QuestionForm';
import { getButtonState } from './utils';

export const AskPage = () => {
  const { status, answer, outcome, errorMessage, handleQuestionAsk, handleQuestionRetry, handleAnswerStop } =
    useAskQuestion();
  const { fieldReference, text, handleTextChange, handleExamplePick, handleFieldFocus } = useQuestionField();
  const isDoneShown = useDoneNotice(outcome);

  const buttonState = getButtonState({ status, isDoneShown });
  // Where a person may not know what to ask: at the start and after a question the handbook does not cover.
  const hasExamples = status === 'idle' || outcome?.isCovered === false;

  return (
    <>
      <Header />
      <main className="mx-auto max-w-2xl px-4 py-8">
        <QuestionForm
          fieldReference={fieldReference}
          text={text}
          buttonState={buttonState}
          onTextChange={handleTextChange}
          onAsk={handleQuestionAsk}
          onStop={handleAnswerStop}
        />
        <AnswerSteps status={status} />
        <AnswerPanel
          status={status}
          outcome={outcome}
          errorMessage={errorMessage}
          onRetry={handleQuestionRetry}
          onFieldFocus={handleFieldFocus}
        >
          <AnswerText text={answer} />
        </AnswerPanel>
        {hasExamples && <ExampleQuestions onPick={handleExamplePick} />}
      </main>
    </>
  );
};
