import type { AnswerCache, CachedAnswer, SaveAnswerOptions } from '@/types/answer-cache';
import type { Ask, AskEvent, LoggedAsk, WarningLog } from '@/types/ask';
import { type AnswerSettings, buildAnswerCacheKey } from '@/utils/build-answer-cache-key';
import { readErrorCode } from '@/utils/read-error-code';

type CachedAskDependencies = {
  ask: Ask;
  cache: AnswerCache;
  answerSettings: AnswerSettings;
};

type FindOptions = {
  cache: AnswerCache;
  cacheKey: string;
  log: WarningLog;
};

type SaveOptions = SaveAnswerOptions & {
  cache: AnswerCache;
  log: WarningLog;
};

type StreamOptions = FindOptions & {
  events: AsyncIterable<AskEvent>;
};

/** A broken cache costs a call of the model, never the answer. */
const findAnswer = async ({ cache, cacheKey, log }: FindOptions) => {
  try {
    return await cache.find(cacheKey);
  } catch (error) {
    log.warn({ errorCode: readErrorCode(error) }, 'answer cache not read');

    return null;
  }
};

const saveAnswer = async ({ cache, log, ...options }: SaveOptions) => {
  try {
    await cache.save(options);
  } catch (error) {
    log.warn({ errorCode: readErrorCode(error) }, 'answer cache not written');
  }
};

const listStoredEvents = ({ text, isCovered, sources }: CachedAnswer): AskEvent[] => {
  const doneEvent: AskEvent = { type: 'done', isCovered, isCutOff: false, sources, usage: null };

  return text === '' ? [doneEvent] : [{ type: 'token', text }, doneEvent];
};

/** A failure or a client who left ends the loop before the save, so only a finished answer is stored. */
const streamAndSave = async function* ({
  events,
  cache,
  cacheKey,
  log
}: StreamOptions): AsyncGenerator<AskEvent, void> {
  let text = '';

  for await (const event of events) {
    if (event.type === 'token') {
      text += event.text;
    } else if (!event.isCutOff) {
      const { isCovered, sources } = event;

      await saveAnswer({ cache, log, cacheKey, answer: { text, isCovered, sources } });
    }

    yield event;
  }
};

/** The same questions get the stored answer for a while, without a call of the embedder and of the model. */
export const createCachedAsk = ({ ask, cache, answerSettings }: CachedAskDependencies): LoggedAsk => {
  return async ({ question, signal, log }) => {
    const cacheKey = buildAnswerCacheKey({ ...answerSettings, question });
    const storedAnswer = await findAnswer({ cache, cacheKey, log });

    if (storedAnswer) {
      return listStoredEvents(storedAnswer);
    }

    const events = await ask({ question, signal });

    return streamAndSave({ events, cache, cacheKey, log });
  };
};
