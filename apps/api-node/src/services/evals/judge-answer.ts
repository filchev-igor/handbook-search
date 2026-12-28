import { z } from 'zod';

import { UpstreamError } from '@/clients/upstream-error';
import { JUDGE_PROMPT_V1 } from '@/prompts/judge-prompt';
import type { JsonModel, JsonPrompt, LlmUsage } from '@/types/llm';
import { buildJudgePrompt, type JudgePart } from '@/utils/build-judge-prompt';
import { estimateCost } from '@/utils/estimate-cost';

const MAX_ATTEMPTS = 2;

// The reason comes before the mark: the model first says why, then decides.
const factMarkSchema = z.object({ number: z.number(), reason: z.string(), isPresent: z.boolean() });
const claimSchema = z.object({ claim: z.string(), reason: z.string() });

export const verdictSchema = z.object({
  facts: z.array(factMarkSchema),
  contradictions: z.array(claimSchema),
  unsupportedClaims: z.array(claimSchema)
});

// Only the shape: zod also adds `$schema`, the name of the JSON Schema version.
const { type, properties, required } = z.toJSONSchema(verdictSchema);
const VERDICT_JSON_SCHEMA = { type, properties, required };

export type Verdict = z.infer<typeof verdictSchema>;

export type JudgeRequest = {
  question: string;
  answer: string;
  /** Empty for a question the handbook does not answer: then only the unsupported claims matter. */
  keyFacts: string[];
  /** The parts the answering model saw. */
  parts: JudgePart[];
};

type JudgeOptions = JudgeRequest & {
  judge: JsonModel;
};

type VerdictText = {
  text: string;
  factCount: number;
};

type UsagePair = {
  first: LlmUsage;
  second: LlmUsage;
};

/** Null when the text is not a verdict on exactly these facts. */
const parseVerdict = ({ text, factCount }: VerdictText): Verdict | null => {
  let rawVerdict: unknown;

  try {
    rawVerdict = JSON.parse(text);
  } catch {
    return null;
  }

  const parsed = verdictSchema.safeParse(rawVerdict);

  if (!parsed.success) {
    return null;
  }

  const numbers = parsed.data.facts.map((fact) => fact.number).toSorted((first, second) => first - second);
  // Every fact once: 1, 2, 3 for three facts. A skipped fact would silently change the score.
  const hasEveryFact = numbers.length === factCount && numbers.every((number, i) => number === i + 1);

  return hasEveryFact ? parsed.data : null;
};

const addTokens = (first: number | null, second: number | null) => {
  return first === null || second === null ? null : first + second;
};

const addUsage = ({ first, second }: UsagePair): LlmUsage => {
  return {
    inputTokens: addTokens(first.inputTokens, second.inputTokens),
    outputTokens: addTokens(first.outputTokens, second.outputTokens)
  };
};

/** Asks the judge and checks its JSON; a broken verdict is asked for once more, and both calls are counted. */
export const judgeAnswer = async ({ judge, question, answer, keyFacts, parts }: JudgeOptions) => {
  const userPrompt = buildJudgePrompt({ question, answer, keyFacts, parts });
  const prompt: JsonPrompt = { systemPrompt: JUDGE_PROMPT_V1, userPrompt, jsonSchema: VERDICT_JSON_SCHEMA };
  let usage: LlmUsage = { inputTokens: 0, outputTokens: 0 };

  for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt += 1) {
    const { text, usage: attemptUsage } = await judge.generateJson(prompt);
    const verdict = parseVerdict({ text, factCount: keyFacts.length });

    usage = addUsage({ first: usage, second: attemptUsage });

    if (verdict) {
      return { verdict, usage, costUsd: estimateCost({ usage, price: judge.price }) };
    }
  }

  throw new UpstreamError({ message: 'The judge gave no valid verdict twice', status: null });
};
