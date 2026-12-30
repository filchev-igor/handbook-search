import { useEffect, useEffectEvent } from 'react';

type TimerOptions = {
  onEnd: () => void;
  durationMs: number;
};

type NoticeTimerOptions = TimerOptions & {
  /** What is shown now; a change starts the time again. */
  notice: unknown;
};

/** Returns the function that cancels the timer. */
const startTimer = ({ onEnd, durationMs }: TimerOptions) => {
  const timer = setTimeout(onEnd, durationMs);

  return () => {
    clearTimeout(timer);
  };
};

/** Calls `onEnd` when the same notice has been there for the given time. */
export const useNoticeTimer = ({ notice, onEnd, durationMs }: NoticeTimerOptions) => {
  // `onEnd` is a new function on every render. An effect event calls the latest one without starting the time again.
  const handleNoticeEnd = useEffectEvent(onEnd);

  useEffect(() => {
    return startTimer({
      onEnd: () => {
        handleNoticeEnd();
      },
      durationMs
    });
  }, [notice, durationMs]);
};
