export type LlmPrompt = {
  /** The rules for the model. */
  systemPrompt: string;
  /** The question and the sources. */
  userPrompt: string;
  signal?: AbortSignal | undefined;
};

/** Tokens counted by the provider, for the log and the price; null when it does not say. */
export type LlmUsage = {
  inputTokens: number | null;
  /** With the tokens of thinking: they are billed as output. */
  outputTokens: number | null;
};

type LlmTextEvent = {
  type: 'text';
  text: string;
};

type LlmFinishEvent = {
  type: 'finish';
  /** The answer hit the limit of output tokens, so its end is missing. */
  isCutOff: boolean;
  usage: LlmUsage;
};

export type LlmEvent = LlmTextEvent | LlmFinishEvent;

/**
 * Text events, then exactly one finish event.
 * Anything else (a refusal, a broken stream, an error in the middle) is thrown as an UpstreamError.
 */
export type StreamAnswer = (prompt: LlmPrompt) => AsyncGenerator<LlmEvent, void>;

export type LlmPrice = {
  usdPerMillionInputTokens: number;
  usdPerMillionOutputTokens: number;
};

/** What the rest of the code depends on; the provider behind it is chosen by config. */
export type LlmClient = {
  provider: string;
  model: string;
  price: LlmPrice;
  streamAnswer: StreamAnswer;
};
