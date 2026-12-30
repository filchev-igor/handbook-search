import { type RefObject, useEffect } from 'react';

const FOCUS_KEY = '/';
const EDITABLE_ELEMENTS = 'input, textarea, select, [contenteditable]';

const isFocusShortcut = (e: KeyboardEvent) => {
  const isTyping = e.target instanceof Element && e.target.matches(EDITABLE_ELEMENTS);
  // Ctrl+/ and the like belong to the browser. Shift is allowed: some keyboards need it to type `/`.
  const hasModifier = e.ctrlKey || e.metaKey || e.altKey;

  return e.key === FOCUS_KEY && !isTyping && !hasModifier;
};

/** Returns the function that stops listening. */
const listenForShortcut = (fieldReference: RefObject<HTMLElement | null>) => {
  const handleKeyDown = (e: KeyboardEvent) => {
    if (isFocusShortcut(e)) {
      // Otherwise the `/` is typed into the field.
      e.preventDefault();
      fieldReference.current?.focus();
    }
  };

  document.addEventListener('keydown', handleKeyDown);

  return () => {
    document.removeEventListener('keydown', handleKeyDown);
  };
};

/** `/` anywhere on the page puts the cursor into the field; inside a field it stays an ordinary character. */
export const useFocusShortcut = (fieldReference: RefObject<HTMLElement | null>) => {
  useEffect(() => {
    return listenForShortcut(fieldReference);
  }, [fieldReference]);
};
