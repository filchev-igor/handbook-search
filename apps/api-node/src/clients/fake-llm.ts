// For the end-to-end tests and `dev:fake`: prepared answers, written slowly enough to see the text grow.
// A word in the question chooses what happens; README.md lists a question for each state of the page.
import { setTimeout as sleep } from 'node:timers/promises';

import type { LlmClient, LlmEvent, LlmPrompt } from '@/types/llm';

import { UpstreamError } from './upstream-error';

const PIECE_PAUSE_MS = 150;
// Long enough to look at the page while it searches.
const SLOW_START_MS = 3_000;
const LONG_ANSWER_PIECES = 200;
const PIECES_BEFORE_FAILURE = 2;
const QUESTION_TAG = '<question>';
const SHORT_ANSWER = ['The support ', 'manager ', 'of the week ', 'is on ', 'call.'];
// About 30 seconds: a test has the time to stop it.
const LONG_ANSWER = Array.from({ length: LONG_ANSWER_PIECES }, (_value, i) => `Step ${(i + 1).toString()}. `);

type FakeOptions = {
  piecePauseMs?: number;
};

const findQuestion = (userPrompt: string) => {
  const questionStart = userPrompt.lastIndexOf(QUESTION_TAG);

  return userPrompt.slice(questionStart).toLowerCase();
};

export const createFakeLlm = ({ piecePauseMs = PIECE_PAUSE_MS }: FakeOptions = {}): LlmClient => {
  const failedQuestions = new Set<string>();

  /** The first try fails and the next one works, so Retry has something to show. */
  const takeNextFailure = (question: string) => {
    if (!question.includes('fail') || failedQuestions.delete(question)) {
      return false;
    }

    failedQuestions.add(question);

    return true;
  };

  const streamAnswer = async function* ({ userPrompt, signal }: LlmPrompt): AsyncGenerator<LlmEvent, void> {
    const sleepOptions = signal ? { signal } : {};
    const question = findQuestion(userPrompt);
    const answer = question.includes('expense') ? LONG_ANSWER : SHORT_ANSWER;
    const isBroken = takeNextFailure(question);
    const pieces = isBroken ? answer.slice(0, PIECES_BEFORE_FAILURE) : answer;

    if (question.includes('slow')) {
      await sleep(SLOW_START_MS, undefined, sleepOptions);
    }

    for (const text of pieces) {
      // Throws an AbortError when the client leaves, as a cancelled `fetch` of a real provider does.
      await sleep(piecePauseMs, undefined, sleepOptions);

      yield { type: 'text', text };
    }

    if (isBroken) {
      throw new UpstreamError({ message: 'The fake model fails on purpose', status: null });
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
