import { useState } from 'react';

import type { AskDoneEvent } from '@/ui/api/contract';

import { useNoticeTimer } from './useNoticeTimer';

const DONE_NOTICE_TIME_MS = 1_400;

/** True for a moment after each finished answer. */
export const useDoneNotice = (outcome: AskDoneEvent | null) => {
  const [seenOutcome, setSeenOutcome] = useState<AskDoneEvent | null>(null);

  // Every answer ends with a new object, so the same answer twice gives two notices.
  const isDoneShown = outcome !== null && outcome !== seenOutcome;

  const handleNoticeEnd = () => {
    setSeenOutcome(outcome);
  };

  useNoticeTimer({ notice: outcome, onEnd: handleNoticeEnd, durationMs: DONE_NOTICE_TIME_MS });

  return isDoneShown;
};
