import type { SearchUsage } from './search';

export type AskRequest = {
  question: string;
  /** Aborts when the client leaves: nobody waits for the answer any more. */
  signal: AbortSignal;
};

/** A page of the handbook, as in contract/openapi.yaml (components.schemas.AskSource). */
export type AskSource = {
  title: string;
  url: string;
};

/** For the log only: what the answer cost and how long it took. */
export type AnswerUsage = {
  provider: string;
  model: string;
  promptVersion: string;
  inputTokens: number | null;
  outputTokens: number | null;
  /** Null when the provider did not count the tokens. */
  costUsd: number | null;
  /** From the call of the model to the first piece of its text. */
  firstTextMs: number;
  answerMs: number;
};

export type AskUsage = {
  search: SearchUsage;
  /** The score of the best part; null when nothing was found at all. */
  topScore: number | null;
  /** Null when no part was relevant, so the model was not called. */
  answer: AnswerUsage | null;
};

export type AskTokenEvent = {
  type: 'token';
  text: string;
};

export type AskDoneEvent = {
  type: 'done';
  isCovered: boolean;
  isCutOff: boolean;
  sources: AskSource[];
  usage: AskUsage;
};

export type AskEvent = AskTokenEvent | AskDoneEvent;

/**
 * Resolves after the search, so a failed search is still a normal error response.
 * The stream gives the text and ends with one done event; a failure of the model is thrown out of the stream.
 */
export type Ask = (request: AskRequest) => Promise<AsyncGenerator<AskEvent, void>>;
