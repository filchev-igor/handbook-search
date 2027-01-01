import { createHash } from 'node:crypto';

import type { LlmName } from '@/types/llm';

// A new version makes every stored answer unreachable: for a change of the key or of the stored format.
const FORMAT_VERSION = 'answer-cache-v1';
const THRESHOLD_DECIMALS = 4;
// Only ASCII: `\s` and lower case of other alphabets are not the same in JavaScript and PHP.
const SPACES = /[ \t\n\v\f\r]+/g;
const LATIN_CAPITALS = /[A-Z]+/g;

/** Everything besides the question that changes an answer. */
export type AnswerSettings = {
  promptVersion: string;
  llmName: LlmName;
  /** With the vector size and the text format. */
  embeddingModel: string;
  relevanceThreshold: number;
  partLimit: number;
};

type KeyOptions = AnswerSettings & {
  /** Already without spaces at both ends, as the route gives it. */
  question: string;
};

const normalizeQuestion = (question: string) => {
  return question.replaceAll(SPACES, ' ').replaceAll(LATIN_CAPITALS, (capitals) => capitals.toLowerCase());
};

/** The key of `x-answer-cache` in contract/openapi.yaml: Laravel must build the same one, or the cache is not shared. */
export const buildAnswerCacheKey = ({
  question,
  promptVersion,
  llmName,
  embeddingModel,
  relevanceThreshold,
  partLimit
}: KeyOptions) => {
  const lines = [
    FORMAT_VERSION,
    promptVersion,
    `${llmName.provider}/${llmName.model}`,
    embeddingModel,
    // As a text of a fixed length: 0.65 and 0.650 are one threshold.
    relevanceThreshold.toFixed(THRESHOLD_DECIMALS),
    String(partLimit),
    normalizeQuestion(question)
  ];
  const keyText = lines.join('\n');

  return createHash('sha256').update(keyText).digest('hex');
};
