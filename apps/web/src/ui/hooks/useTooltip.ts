import { useEffect, useState } from 'react';

type Tooltip = {
  /** False after Escape, until the control calls `handleTooltipRestore` (the pointer, the focus or a click). */
  isTooltipAllowed: boolean;
  handleTooltipRestore: () => void;
};

/** Returns the function that stops listening. */
const listenForEscape = (onEscape: () => void) => {
  const handleKeyDown = (e: KeyboardEvent) => {
    if (e.key === 'Escape') {
      onEscape();
    }
  };

  document.addEventListener('keydown', handleKeyDown);

  return () => {
    document.removeEventListener('keydown', handleKeyDown);
  };
};

/**
 * Lets Escape close a tooltip that CSS shows on hover and focus (WCAG 1.4.13).
 * The key is caught on the whole page: when only the pointer is on the control, the focus is somewhere else.
 */
export const useTooltip = (): Tooltip => {
  const [isTooltipAllowed, setIsTooltipAllowed] = useState(true);

  const handleTooltipRestore = () => {
    setIsTooltipAllowed(true);
  };

  useEffect(() => {
    return listenForEscape(() => {
      setIsTooltipAllowed(false);
    });
  }, []);

  return { isTooltipAllowed, handleTooltipRestore };
};
