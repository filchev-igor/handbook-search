import { z } from 'zod';

import type { LlmClient, LlmEvent, LlmPrompt } from '@/types/llm';
import { readEventData, readLines } from '@/utils/read-lines';

import { MAX_OUTPUT_TOKENS, translateStream } from './llm-stream';
import { postForStream } from './post-for-stream';
import { UpstreamError } from './upstream-error';

export const GEMINI_LLM_MODEL = 'gemini-3.5-flash-lite';
const GEMINI_API_URL = 'https://generativelanguage.googleapis.com';
const GEMINI_SILENCE_TIMEOUT_MS = 30_000;

const usageSchema = z.object({
  total_input_tokens: z.number().int().optional(),
  total_output_tokens: z.number().int().optional(),
  total_thought_tokens: z.number().int().optional()
});

// Only the fields we read; events of other types pass with all of them missing.
const eventSchema = z.object({
  event_type: z.string(),
  delta: z.object({ type: z.string(), text: z.string().optional() }).optional(),
  interaction: z.object({ status: z.string().optional(), usage: usageSchema.optional() }).optional(),
  error: z.object({ message: z.string().optional() }).optional()
});

type GeminiEvent = z.infer<typeof eventSchema>;

type GeminiUsage = z.infer<typeof usageSchema>;

type GeminiOptions = {
  apiKey: string;
  /** Tests point it to a local server. */
  baseUrl?: string | undefined;
  silenceTimeoutMs?: number | undefined;
  retryDelayMs?: number | undefined;
};

const sumOutputTokens = ({
  total_output_tokens: answerTokens,
  total_thought_tokens: thoughtTokens = 0
}: GeminiUsage) => {
  // Gemini counts thinking apart from the answer, but bills both as output.
  return answerTokens === undefined ? null : answerTokens + thoughtTokens;
};

const createFinishEvent = ({ interaction }: GeminiEvent): LlmEvent => {
  const { status, usage = {} } = interaction ?? {};
  const isCutOff = status === 'incomplete';
  const isFinished = status === 'completed' || isCutOff;

  if (!isFinished) {
    throw new UpstreamError({ message: `Gemini ended with the status "${status ?? 'unknown'}"`, status: null });
  }

  return {
    type: 'finish',
    isCutOff,
    usage: { inputTokens: usage.total_input_tokens ?? null, outputTokens: sumOutputTokens(usage) }
  };
};

const translateEvent = (event: GeminiEvent): LlmEvent | null => {
  const { event_type: eventType, delta, error } = event;

  if (eventType === 'error') {
    throw new UpstreamError({ message: `Gemini stopped: ${error?.message ?? 'no reason given'}`, status: null });
  }

  // Thinking comes as deltas of other types (`thought_summary`, `thought_signature`).
  if (eventType === 'step.delta' && delta?.type === 'text' && delta.text) {
    return { type: 'text', text: delta.text };
  }

  if (eventType === 'interaction.completed') {
    return createFinishEvent(event);
  }

  return null;
};

export const createGeminiLlm = ({
  apiKey,
  baseUrl = GEMINI_API_URL,
  silenceTimeoutMs = GEMINI_SILENCE_TIMEOUT_MS,
  retryDelayMs
}: GeminiOptions): LlmClient => {
  const streamAnswer = ({ systemPrompt, userPrompt, signal }: LlmPrompt) => {
    const parts = postForStream({
      url: `${baseUrl}/v1beta/interactions`,
      // In a header, not in the URL: URLs end up in logs.
      headers: { 'x-goog-api-key': apiKey },
      body: {
        model: GEMINI_LLM_MODEL,
        system_instruction: systemPrompt,
        input: userPrompt,
        stream: true,
        // By default Google keeps the request and the answer for later turns; we have no later turns.
        store: false,
        // The answer is already in the sources, so long thinking would only delay the first word.
        generation_config: { max_output_tokens: MAX_OUTPUT_TOKENS, thinking_level: 'minimal' }
      },
      silenceTimeoutMs,
      retryDelayMs,
      signal
    });
    const lines = readLines(parts);
    const rawEvents = readEventData(lines);

    return translateStream({ rawEvents, schema: eventSchema, translateEvent });
  };

  return {
    provider: 'gemini',
    model: GEMINI_LLM_MODEL,
    // The paid tier, December 2026.
    price: { usdPerMillionInputTokens: 0.3, usdPerMillionOutputTokens: 2.5 },
    streamAnswer
  };
};
