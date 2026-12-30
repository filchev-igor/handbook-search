import { useState } from 'react';

import { useNoticeTimer } from './useNoticeTimer';

const COPY_NOTICE_TIME_MS = 2_000;

type CopyStage = 'ready' | 'copied' | 'failed';

type CopyText = {
  /** `copied` and `failed` last for a moment after a click. */
  copyState: CopyStage;
  handleTextCopy: () => void;
};

const writeToClipboard = async (text: string): Promise<CopyStage> => {
  try {
    await navigator.clipboard.writeText(text);

    return 'copied';
  } catch {
    // The browser may refuse it, and on a page without HTTPS (except localhost) there is no clipboard at all.
    return 'failed';
  }
};

export const useCopyText = (text: string): CopyText => {
  const [copyState, setCopyState] = useState<CopyStage>('ready');

  const handleTextCopy = () => {
    void writeToClipboard(text).then(setCopyState);
  };

  const handleNoticeEnd = () => {
    setCopyState('ready');
  };

  useNoticeTimer({ notice: copyState, onEnd: handleNoticeEnd, durationMs: COPY_NOTICE_TIME_MS });

  return { copyState, handleTextCopy };
};
