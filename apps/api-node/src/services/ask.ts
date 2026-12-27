import { UpstreamError } from '@/clients/upstream-error';
import { ANSWER_PROMPT_V1, ANSWER_PROMPT_VERSION, NOT_COVERED_MARKER } from '@/prompts/answer-prompt';
import type { AnswerUsage, Ask, AskEvent, AskRequest, AskSource, AskTokenEvent, AskUsage } from '@/types/ask';
import type { LlmClient, LlmUsage } from '@/types/llm';
import { AnswerUnavailableError } from '@/types/request-errors';
import type { Search, SearchResult } from '@/types/search';
import { buildAnswerPrompt } from '@/utils/build-answer-prompt';
import { detectMarker, type MarkerState } from '@/utils/detect-marker';
import { estimateCost } from '@/utils/estimate-cost';

// Five parts of at most 400 tokens: about 2,000 tokens of the prompt.
const PART_LIMIT = 5;

type AskDependencies = {
  search: Search;
  llm: LlmClient;
  /** A part with a lower score is not shown to the model; without any part the question is "not covered". */
  relevanceThreshold: number;
};

type AnswerOptions = AskRequest & {
  llm: LlmClient;
  parts: SearchResult[];
};

type AnswerOutcome = {
  isCovered: boolean;
  isCutOff: boolean;
  usage: AnswerUsage;
};

type UsageOptions = {
  llm: LlmClient;
  tokens: LlmUsage;
  startedAt: number;
  firstTextAt: number;
};

type EventsOptions = AnswerOptions & {
  usage: Omit<AskUsage, 'answer'>;
};

const listPages = (parts: SearchResult[]): AskSource[] => {
  // Several parts may come from one page. A Map keeps the first place of a key, so the best page stays first.
  const pages = new Map(parts.map(({ title, url }) => [url, { title, url }]));

  return [...pages.values()];
};

const createAnswerUsage = ({ llm, tokens, startedAt, firstTextAt }: UsageOptions): AnswerUsage => {
  const firstTextMs = firstTextAt - startedAt;
  const answerMs = performance.now() - startedAt;

  return {
    provider: llm.provider,
    model: llm.model,
    promptVersion: ANSWER_PROMPT_VERSION,
    ...tokens,
    costUsd: estimateCost({ usage: tokens, price: llm.price }),
    firstTextMs: Math.round(firstTextMs),
    answerMs: Math.round(answerMs)
  };
};

/**
 * Gives the text of the model and returns how the answer ended.
 * The first pieces are held back while they may still be the "not covered" marker, so the reader never sees it.
 */
const streamAnswerText = async function* ({
  llm,
  question,
  parts,
  signal
}: AnswerOptions): AsyncGenerator<AskTokenEvent, AnswerOutcome> {
  const userPrompt = buildAnswerPrompt({ question, parts });
  const startedAt = performance.now();
  let firstTextAt: number | null = null;
  let heldText = '';
  let markerState: MarkerState = 'possible';

  for await (const event of llm.streamAnswer({ systemPrompt: ANSWER_PROMPT_V1, userPrompt, signal })) {
    if (event.type === 'finish') {
      const hasText = markerState !== 'possible' || heldText.trim() !== '';

      if (firstTextAt === null || !hasText) {
        throw new UpstreamError({ message: 'The model gave an empty answer', status: null });
      }

      // The whole answer was so short that it could still be the start of the marker, for example "No".
      if (markerState === 'possible') {
        yield { type: 'token', text: heldText };
      }

      const usage = createAnswerUsage({ llm, tokens: event.usage, startedAt, firstTextAt });

      return { isCovered: markerState !== 'found', isCutOff: event.isCutOff, usage };
    }

    firstTextAt ??= performance.now();

    if (markerState === 'absent') {
      yield { type: 'token', text: event.text };
    }

    if (markerState === 'possible') {
      heldText += event.text;
      markerState = detectMarker({ text: heldText, marker: NOT_COVERED_MARKER });

      if (markerState === 'absent') {
        yield { type: 'token', text: heldText };
      }
    }
  }

  throw new UpstreamError({ message: 'The model ended without a finish event', status: null });
};

const streamEvents = async function* ({ usage, ...options }: EventsOptions): AsyncGenerator<AskEvent, void> {
  if (options.parts.length === 0) {
    yield { type: 'done', isCovered: false, isCutOff: false, sources: [], usage: { ...usage, answer: null } };

    return;
  }

  try {
    const { isCovered, isCutOff, usage: answerUsage } = yield* streamAnswerText(options);
    const sources = isCovered ? listPages(options.parts) : [];

    yield { type: 'done', isCovered, isCutOff, sources, usage: { ...usage, answer: answerUsage } };
  } catch (error) {
    if (error instanceof UpstreamError) {
      throw new AnswerUnavailableError('The model did not finish the answer', { cause: error });
    }

    throw error;
  }
};

/** Connects the answer to its search and model; the route gets only the finished function. */
export const createAsk = ({ search, llm, relevanceThreshold }: AskDependencies): Ask => {
  return async ({ question, signal }: AskRequest) => {
    const { results, usage: searchUsage } = await search({ query: question, limit: PART_LIMIT, signal });

    // The client may have left during the search: do not start a paid call for nobody.
    signal.throwIfAborted();

    const parts = results.filter((result) => result.score >= relevanceThreshold);
    const usage = { search: searchUsage, topScore: results[0]?.score ?? null };

    return streamEvents({ llm, question, parts, signal, usage });
  };
};
