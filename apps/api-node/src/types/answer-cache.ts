import type { AskSource } from './ask';

/** A finished answer, as in the table answer_cache. */
export type CachedAnswer = {
  /** Empty when the handbook does not cover the question. */
  text: string;
  isCovered: boolean;
  sources: AskSource[];
};

export type SaveAnswerOptions = {
  cacheKey: string;
  answer: CachedAnswer;
};

export type AnswerCache = {
  /** Null when there is no answer or its time is over. */
  find: (cacheKey: string) => Promise<CachedAnswer | null>;
  save: (options: SaveAnswerOptions) => Promise<void>;
};
