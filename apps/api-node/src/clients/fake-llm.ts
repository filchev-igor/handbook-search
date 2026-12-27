// For the end-to-end tests: prepared answers, written slowly enough to see the text grow.
import { setTimeout as sleep } from 'node:timers/promises';

import type { LlmClient, LlmEvent, LlmPrompt } from '@/types/llm';

const PIECE_PAUSE_MS = 150;
const LONG_ANSWER_PIECES = 200;
const QUESTION_TAG = '<question>';
const SHORT_ANSWER = ['The support ', 'manager ', 'of the week ', 'is on ', 'call.'];
// About 30 seconds: a test has the time to stop it.
const LONG_ANSWER = Array.from({ length: LONG_ANSWER_PIECES }, (_value, i) => `Step ${(i + 1).toString()}. `);

type FakeOptions = {
  piecePauseMs?: number;
};

const findAnswer = (userPrompt: string) => {
  const questionStart = userPrompt.lastIndexOf(QUESTION_TAG);
  const question = userPrompt.slice(questionStart).toLowerCase();

  return question.includes('expense') ? LONG_ANSWER : SHORT_ANSWER;
};

export const createFakeLlm = ({ piecePauseMs = PIECE_PAUSE_MS }: FakeOptions = {}): LlmClient => {
  const streamAnswer = async function* ({ userPrompt, signal }: LlmPrompt): AsyncGenerator<LlmEvent, void> {
    const sleepOptions = signal ? { signal } : {};

    for (const text of findAnswer(userPrompt)) {
      // Throws an AbortError when the client leaves, as a cancelled `fetch` of a real provider does.
      await sleep(piecePauseMs, undefined, sleepOptions);

      yield { type: 'text', text };
    }

    yield { type: 'finish', isCutOff: false, usage: { inputTokens: 0, outputTokens: 0 } };
  };

  return {
    provider: 'fake',
    model: 'fake-llm',
    price: { usdPerMillionInputTokens: 0, usdPerMillionOutputTokens: 0 },
    streamAnswer
  };
};
