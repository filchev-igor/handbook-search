import { useEffect, useState } from 'react';

import type { AskDoneEvent } from '@/ui/api/contract';

const DONE_NOTICE_TIME_MS = 1_400;

/** Returns the function that cancels the timer. */
const startNoticeTimer = (onEnd: () => void) => {
  const timer = setTimeout(onEnd, DONE_NOTICE_TIME_MS);

  return () => {
    clearTimeout(timer);
  };
};

/** True for a moment after each finished answer. */
export const useDoneNotice = (outcome: AskDoneEvent | null) => {
  const [seenOutcome, setSeenOutcome] = useState<AskDoneEvent | null>(null);

  // Every answer ends with a new object, so the same answer twice gives two notices.
  const isDoneShown = outcome !== null && outcome !== seenOutcome;

  useEffect(() => {
    return startNoticeTimer(() => {
      setSeenOutcome(outcome);
    });
  }, [outcome]);

  return isDoneShown;
};
