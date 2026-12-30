import { type ChangeEvent, type KeyboardEvent, type SubmitEvent, useState } from 'react';

import { QUESTION_MAX_LENGTH } from '@/ui/constants';

const COUNTER_FROM_LENGTH = 450;

type QuestionFormProps = {
  isInProgress: boolean;
  onAsk: (question: string) => void;
  onStop: () => void;
};

export const QuestionForm = ({ isInProgress, onAsk, onStop }: QuestionFormProps) => {
  const [text, setText] = useState('');

  // The server also counts the length without the spaces at both ends.
  const question = text.trim();
  // Whole characters, as the server counts them: `question.length` counts an emoji as two.
  const characterCount = Array.from(question).length;
  const isTooLong = characterCount > QUESTION_MAX_LENGTH;
  const isAskAllowed = question !== '' && !isTooLong;
  const hasCounter = characterCount >= COUNTER_FROM_LENGTH;
  const counterText = ` ${String(characterCount)} of ${String(QUESTION_MAX_LENGTH)} characters.`;

  const handleTextChange = (e: ChangeEvent<HTMLTextAreaElement>) => {
    setText(e.target.value);
  };

  const handleQuestionSubmit = (e: SubmitEvent<HTMLFormElement>) => {
    e.preventDefault();

    if (isAskAllowed) {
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
    <form className="mt-6" onSubmit={handleQuestionSubmit}>
      <label className="font-medium" htmlFor="question">
        Your question
      </label>
      <textarea
        id="question"
        className="mt-1 block w-full rounded border border-gray-500 p-2"
        rows={3}
        value={text}
        aria-describedby="question-hint"
        aria-invalid={isTooLong}
        onChange={handleTextChange}
        onKeyDown={handleTextKeyDown}
      />
      <p id="question-hint" className="mt-1 text-sm text-gray-600">
        Enter sends, Shift+Enter adds a line.
        {hasCounter && counterText}
      </p>
      <div className="mt-2 flex gap-2">
        <button
          type="submit"
          className="rounded bg-blue-700 px-4 py-2 text-white disabled:bg-gray-500"
          disabled={!isAskAllowed}
        >
          Ask
        </button>
        {isInProgress && (
          <button type="button" className="rounded border border-gray-500 px-4 py-2" onClick={onStop}>
            Stop
          </button>
        )}
      </div>
    </form>
  );
};
