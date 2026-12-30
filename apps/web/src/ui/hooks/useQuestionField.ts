import { type RefObject, useRef, useState } from 'react';

import { useFocusShortcut } from './useFocusShortcut';

type QuestionField = {
  fieldReference: RefObject<HTMLTextAreaElement | null>;
  text: string;
  handleTextChange: (text: string) => void;
  /** Only fills the field: a question costs money, so the person sends it. */
  handleExamplePick: (example: string) => void;
  handleFieldFocus: () => void;
};

/** The text of the question, and the ways back into its field from other places of the page. */
export const useQuestionField = (): QuestionField => {
  const fieldReference = useRef<HTMLTextAreaElement>(null);

  useFocusShortcut(fieldReference);

  const [text, setText] = useState('');

  const handleFieldFocus = () => {
    // The browser also scrolls to the field, so it is one tap away from the end of a long answer.
    fieldReference.current?.focus();
  };

  const handleExamplePick = (example: string) => {
    setText(example);
    handleFieldFocus();
  };

  return { fieldReference, text, handleTextChange: setText, handleExamplePick, handleFieldFocus };
};
