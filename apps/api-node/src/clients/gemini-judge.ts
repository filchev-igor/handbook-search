import { z } from 'zod';

import type { JsonModel, JsonPrompt } from '@/types/llm';

import { geminiUsageSchema, translateGeminiUsage } from './gemini-usage';
import { postJson } from './post-json';
import { UpstreamError } from './upstream-error';

export const GEMINI_JUDGE_MODEL = 'gemini-3.8-flash';
const GEMINI_API_URL = 'https://generativelanguage.googleapis.com';
const JUDGE_TIMEOUT_MS = 120_000;
// The verdict takes a few hundred tokens; the rest is room for thinking, which counts as output.
const JUDGE_MAX_OUTPUT_TOKENS = 8_192;
const NEW_PRICE_START = Date.parse('2027-01-01T00:00:00Z');
// The paid tier: Google doubles the price on that day.
const PRICE_OF_2026 = { usdPerMillionInputTokens: 0.75, usdPerMillionOutputTokens: 3.75 };
const PRICE_OF_2027 = { usdPerMillionInputTokens: 1.5, usdPerMillionOutputTokens: 7.5 };

const contentSchema = z.object({ type: z.string(), text: z.string().optional() });

const interactionSchema = z.object({
  status: z.string(),
  // Steps of other types (thinking) may have no content.
  steps: z.array(z.object({ type: z.string(), content: z.array(contentSchema).optional() })).default([]),
  usage: geminiUsageSchema.default({})
});

type Interaction = z.infer<typeof interactionSchema>;

type JudgeOptions = {
  apiKey: string;
  /** Tests point it to a local server. */
  baseUrl?: string | undefined;
  retryDelayMs?: number | undefined;
  /** The time that decides the price. */
  now?: number | undefined;
};

const readOutputText = ({ steps }: Interaction) => {
  const outputSteps = steps.filter((step) => step.type === 'model_output');
  const blocks = outputSteps.flatMap((step) => step.content ?? []);

  return blocks.map((block) => block.text ?? '').join('');
};

const parseInteraction = (rawInteraction: unknown) => {
  const parsed = interactionSchema.safeParse(rawInteraction);

  if (!parsed.success) {
    throw new UpstreamError({ message: 'Unexpected answer of the judge', status: null, cause: parsed.error });
  }

  if (parsed.data.status !== 'completed') {
    const message = `The judge ended with the status "${parsed.data.status}"`;

    throw new UpstreamError({ message, status: null });
  }

  return parsed.data;
};

/** The judge of the evals: a stronger model than the one that answers (decision 63). */
export const createGeminiJudge = ({
  apiKey,
  baseUrl = GEMINI_API_URL,
  retryDelayMs,
  now = Date.now()
}: JudgeOptions): JsonModel => {
  const generateJson = async ({ systemPrompt, userPrompt, jsonSchema }: JsonPrompt) => {
    const rawInteraction = await postJson({
      url: `${baseUrl}/v1beta/interactions`,
      headers: { 'x-goog-api-key': apiKey },
      body: {
        model: GEMINI_JUDGE_MODEL,
        system_instruction: systemPrompt,
        input: userPrompt,
        store: false,
        response_format: { type: 'text', mime_type: 'application/json', schema: jsonSchema },
        // No temperature: this model ignores it without a warning. `low` is its shortest thinking.
        generation_config: { max_output_tokens: JUDGE_MAX_OUTPUT_TOKENS, thinking_level: 'low' }
      },
      timeoutMs: JUDGE_TIMEOUT_MS,
      retryDelayMs
    });
    const interaction = parseInteraction(rawInteraction);

    return { text: readOutputText(interaction), usage: translateGeminiUsage(interaction.usage) };
  };

  return {
    model: GEMINI_JUDGE_MODEL,
    price: now < NEW_PRICE_START ? PRICE_OF_2026 : PRICE_OF_2027,
    generateJson
  };
};
