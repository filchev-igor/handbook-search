import { type KeyboardEvent, type SubmitEvent, useState } from 'react';

import { Button } from '@/ui/components/shared/Button/Button';
import { TextArea } from '@/ui/components/shared/TextArea/TextArea';
import { QUESTION_MAX_LENGTH } from '@/ui/constants';
import type { ButtonState } from '@/ui/types/button';

const COUNTER_FROM_LENGTH = 450;

type QuestionFormProps = {
  buttonState: ButtonState;
  onAsk: (question: string) => void;
  onStop: () => void;
};

export const QuestionForm = ({ buttonState, onAsk, onStop }: QuestionFormProps) => {
  const [text, setText] = useState('');

  // The server also counts the length without the spaces at both ends.
  const question = text.trim();
  // Whole characters, as the server counts them: `question.length` counts an emoji as two.
  const characterCount = Array.from(question).length;
  const isTooLong = characterCount > QUESTION_MAX_LENGTH;
  const isAskAllowed = question !== '' && !isTooLong;
  const isWorking = buttonState === 'working';
  // An answer can be stopped also when the field was emptied meanwhile.
  const isButtonEnabled = isAskAllowed || isWorking;
  const hasCounter = characterCount >= COUNTER_FROM_LENGTH;
  const counterText = `${String(characterCount)} of ${String(QUESTION_MAX_LENGTH)}`;

  const handleQuestionSubmit = (e: SubmitEvent<HTMLFormElement>) => {
    e.preventDefault();

    // Enter while an answer is being written: it must not stop that answer and send a second paid question.
    if (isAskAllowed && !isWorking) {
      onAsk(question);
    }
  };

  const handleTextKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    // While a word is being composed (Chinese, Japanese), Enter only confirms the word.
    const isSubmitKey = e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing;

    if (isSubmitKey) {
      e.preventDefault();
      e.currentTarget.form?.requestSubmit();
    }
  };

  return (
    <form onSubmit={handleQuestionSubmit}>
      <TextArea
        id="question"
        label="Ask the Support handbook"
        value={text}
        hintId="question-hint"
        isValid={!isTooLong}
        onChange={setText}
        onKeyDown={handleTextKeyDown}
      />
      <div id="question-hint" className="mt-2 flex justify-between gap-4 text-sm text-muted">
        <p>Enter sends, Shift+Enter adds a line.</p>
        {hasCounter && <p className="shrink-0">{counterText}</p>}
      </div>
      <div className="mt-4">
        <Button state={buttonState} label="Ask" isEnabled={isButtonEnabled} onStop={onStop} />
      </div>
    </form>
  );
};
