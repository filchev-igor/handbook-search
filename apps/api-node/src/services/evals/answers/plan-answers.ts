import { ANSWER_PROMPT_V2 } from '@/prompts/answer-prompt';
import { JUDGE_PROMPT_V1 } from '@/prompts/judge-prompt';
import type { EvalQuestion } from '@/services/evals/question-set';
import type { LlmPrice } from '@/types/llm';
import { estimateCost } from '@/utils/estimate-cost';
import { estimateTokens } from '@/utils/estimate-tokens';

import type { AnswerRecord, VerdictRecord } from './run-records';

// A part of the main database with its headings: 185 tokens on average, rounded up.
const TOKENS_PER_PART = 230;
const QUESTION_TOKENS = 50;
const ANSWER_OUTPUT_TOKENS = 150;
// The question, the facts and the answer.
const JUDGED_TEXT_TOKENS = 300;
// Mostly thinking, so this is the least certain number of the estimate.
const VERDICT_OUTPUT_TOKENS = 1_000;

type PlanOptions = {
  questions: EvalQuestion[];
  answers: AnswerRecord[];
  verdicts: VerdictRecord[];
  partLimit: number;
  answerPrice: LlmPrice;
  judgePrice: LlmPrice;
};

/** What is left to pay for. The judge is counted for every open question, though a refusal needs no verdict. */
export const planAnswers = ({ questions, answers, verdicts, partLimit, answerPrice, judgePrice }: PlanOptions) => {
  const answersById = new Map(answers.map((answer) => [answer.id, answer]));
  const judgedIds = new Set(verdicts.map((verdict) => verdict.id));
  const openQuestions = questions.filter(({ id }) => !answersById.has(id));
  const unjudgedQuestions = questions.filter(({ id }) => {
    return answersById.get(id)?.isCovered !== false && !judgedIds.has(id);
  });

  const partTokens = partLimit * TOKENS_PER_PART;
  const answerInputTokens = estimateTokens(ANSWER_PROMPT_V2.length) + partTokens + QUESTION_TOKENS;
  const judgeInputTokens = estimateTokens(JUDGE_PROMPT_V1.length) + partTokens + JUDGED_TEXT_TOKENS;
  const answerUsage = { inputTokens: answerInputTokens, outputTokens: ANSWER_OUTPUT_TOKENS };
  const verdictUsage = { inputTokens: judgeInputTokens, outputTokens: VERDICT_OUTPUT_TOKENS };
  const answerCostUsd = estimateCost({ usage: answerUsage, price: answerPrice }) ?? 0;
  const verdictCostUsd = estimateCost({ usage: verdictUsage, price: judgePrice }) ?? 0;

  return {
    answerCalls: openQuestions.length,
    // Every question is embedded twice: for the answer and for the parts we give to the judge.
    embeddingCalls: openQuestions.length * 2,
    judgeCalls: unjudgedQuestions.length,
    costUsd: openQuestions.length * answerCostUsd + unjudgedQuestions.length * verdictCostUsd
  };
};
