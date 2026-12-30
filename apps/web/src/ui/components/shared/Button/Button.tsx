import type { KeyboardEvent, MouseEvent } from 'react';

import { CheckIcon } from '@/ui/components/shared/CheckIcon';
import { Spinner } from '@/ui/components/shared/Spinner';
import type { ButtonState } from '@/ui/types/button';

import {
  BUTTON_ARROW_STYLES,
  BUTTON_BLOB_STYLES,
  BUTTON_BORDER_STYLES,
  BUTTON_STYLES,
  getButtonFaceStyles
} from './styles';

type ButtonProps = {
  state: ButtonState;
  /** What a press does when nothing is running; it submits the form around the button. */
  label: string;
  isEnabled: boolean;
  onStop: () => void;
};

/** One button for the start and the stop of a long action, so the way out is where the person has just pressed. */
export const Button = ({ state, label, isEnabled, onStop }: ButtonProps) => {
  const isWorking = state === 'working';
  const isDone = state === 'done';
  const isReady = state === 'ready';

  const handleButtonClick = (e: MouseEvent<HTMLButtonElement>) => {
    // The second click of a double click would stop the question it has just sent, or send a stopped one again.
    const isRepeatedClick = e.detail > 1;

    if (isWorking || isRepeatedClick) {
      e.preventDefault();
    }

    if (isWorking && !isRepeatedClick) {
      onStop();
    }
  };

  const handleButtonKeyDown = (e: KeyboardEvent<HTMLButtonElement>) => {
    // A held Enter presses a button again and again: it would send, stop and send the question in turn.
    if (e.key === 'Enter' && e.repeat) {
      e.preventDefault();
    }
  };

  return (
    <button
      type="submit"
      className={BUTTON_STYLES}
      aria-label={isWorking ? 'Stop' : label}
      data-working={isWorking || undefined}
      disabled={!isEnabled}
      onClick={handleButtonClick}
      onKeyDown={handleButtonKeyDown}
    >
      <span aria-hidden="true" className="absolute inset-0 flex">
        <span className={BUTTON_BLOB_STYLES} />
        <span className={`${BUTTON_BLOB_STYLES} delay-80`} />
        <span className={`${BUTTON_BLOB_STYLES} delay-160`} />
        <span className={`${BUTTON_BLOB_STYLES} delay-240`} />
      </span>
      <span aria-hidden="true" className={BUTTON_BORDER_STYLES} />
      <span aria-hidden="true" className={getButtonFaceStyles({ isShown: isReady })}>
        {label}
        <svg className={BUTTON_ARROW_STYLES} viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="2">
          <path d="M2 8h11M9 4l4 4-4 4" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </span>
      <span aria-hidden="true" className={getButtonFaceStyles({ isShown: isWorking })}>
        <Spinner />
        Stop
      </span>
      <span aria-hidden="true" className={getButtonFaceStyles({ isShown: isDone })}>
        <CheckIcon />
        Done
      </span>
    </button>
  );
};
