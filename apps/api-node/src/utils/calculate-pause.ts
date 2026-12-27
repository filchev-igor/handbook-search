import type { EmbeddingPace } from '@/types/embedder';

const MS_PER_MINUTE = 60_000;

type PauseOptions = {
  textCount: number;
  tokenCount: number;
  pace: EmbeddingPace;
};

/**
 * How long to wait after a call, so that calls of this size stay within both limits of a minute.
 * With 80 texts and 24,000 tokens a minute, a call of 20 texts and 12,000 tokens uses 1/4 of the first limit
 * and 1/2 of the second: the larger share wins, the pause is 30 s.
 */
export const calculatePauseMs = ({ textCount, tokenCount, pace }: PauseOptions) => {
  const textShare = textCount / pace.textsPerMinute;
  const tokenShare = tokenCount / pace.tokensPerMinute;
  const pauseMs = Math.max(textShare, tokenShare) * MS_PER_MINUTE;

  return Math.ceil(pauseMs);
};
