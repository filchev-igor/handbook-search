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
  /** Null when the answer came from the cache: nobody was called. */
  usage: AskUsage | null;
};

export type AskEvent = AskTokenEvent | AskDoneEvent;

/**
 * Resolves after the search, so a failed search is still a normal error response.
 * The stream gives the text and ends with one done event; a failure of the model is thrown out of the stream.
 */
export type Ask = (request: AskRequest) => Promise<AsyncGenerator<AskEvent, void>>;

/** The part of the logger of a request that the cache needs; its lines carry the id of the request. */
export type WarningLog = {
  warn: (fields: object, message: string) => void;
};

/** What the route calls: `Ask` itself, or `Ask` behind the cache. */
export type LoggedAsk = (request: AskRequest & { log: WarningLog }) => Promise<AsyncIterable<AskEvent> | AskEvent[]>;
