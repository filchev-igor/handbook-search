import { useEffect, useState } from 'react';

const COPY_NOTICE_TIME_MS = 2_000;

type CopyState = 'ready' | 'copied' | 'failed';

type CopyText = {
  /** `copied` and `failed` last for a moment after a click. */
  copyState: CopyState;
  handleTextCopy: () => void;
};

const writeToClipboard = async (text: string): Promise<CopyState> => {
  try {
    await navigator.clipboard.writeText(text);

    return 'copied';
  } catch {
    // The browser may refuse it, and on a page without HTTPS (except localhost) there is no clipboard at all.
    return 'failed';
  }
};

/** Returns the function that cancels the timer. */
const startNoticeTimer = (onEnd: () => void) => {
  const timer = setTimeout(onEnd, COPY_NOTICE_TIME_MS);

  return () => {
    clearTimeout(timer);
  };
};

export const useCopyText = (text: string): CopyText => {
  const [copyState, setCopyState] = useState<CopyState>('ready');

  const handleTextCopy = () => {
    void writeToClipboard(text).then(setCopyState);
  };

  useEffect(() => {
    return startNoticeTimer(() => {
      setCopyState('ready');
    });
  }, [copyState]);

  return { copyState, handleTextCopy };
};
