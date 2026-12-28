import { z } from 'zod';

import type { LlmUsage } from '@/types/llm';

export const geminiUsageSchema = z.object({
  total_input_tokens: z.number().int().optional(),
  total_output_tokens: z.number().int().optional(),
  total_thought_tokens: z.number().int().optional()
});

type GeminiUsage = z.infer<typeof geminiUsageSchema>;

const sumOutputTokens = ({
  total_output_tokens: answerTokens,
  total_thought_tokens: thoughtTokens = 0
}: GeminiUsage) => {
  // Gemini counts thinking apart from the answer, but bills both as output.
  return answerTokens === undefined ? null : answerTokens + thoughtTokens;
};

export const translateGeminiUsage = (usage: GeminiUsage): LlmUsage => {
  return { inputTokens: usage.total_input_tokens ?? null, outputTokens: sumOutputTokens(usage) };
};
