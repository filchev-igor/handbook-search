import { z } from 'zod';

import type { LlmClient, LlmEvent, LlmPrompt } from '@/types/llm';
import { readEventData, readLines } from '@/utils/read-lines';

import { MAX_OUTPUT_TOKENS, translateStream } from './llm-stream';
import { postForStream } from './post-for-stream';
import { UpstreamError } from './upstream-error';

export const CLAUDE_LLM_MODEL = 'claude-haiku-5-5';
const CLAUDE_API_URL = 'https://api.anthropic.com';
// The version of the API, not of the model: Anthropic changes the format only under a new date.
const CLAUDE_API_VERSION = '2026-10-21';
const CLAUDE_SILENCE_TIMEOUT_MS = 30_000;

// Only the fields we read; events of other types (`ping`, `content_block_start`) pass with all of them missing.
const eventSchema = z.object({
  type: z.string(),
  message: z.object({ usage: z.object({ input_tokens: z.number().int() }) }).optional(),
  delta: z
    .object({ type: z.string().optional(), text: z.string().optional(), stop_reason: z.string().nullish() })
    .optional(),
  usage: z.object({ output_tokens: z.number().int() }).optional(),
  error: z.object({ message: z.string() }).optional()
});

type ClaudeEvent = z.infer<typeof eventSchema>;

type ClaudeOptions = {
  apiKey: string;
  /** Tests point it to a local server. */
  baseUrl?: string | undefined;
  silenceTimeoutMs?: number | undefined;
  retryDelayMs?: number | undefined;
};

type FinishOptions = {
  event: ClaudeEvent;
  inputTokens: number | null;
};

const createFinishEvent = ({ event, inputTokens }: FinishOptions): LlmEvent => {
  const stopReason = event.delta?.stop_reason ?? 'unknown';
  const isCutOff = stopReason === 'max_tokens';
  const isFinished = stopReason === 'end_turn' || isCutOff;

  // For example `refusal`: the safety filter of the model stopped the answer.
  if (!isFinished) {
    throw new UpstreamError({ message: `Claude ended with the reason "${stopReason}"`, status: null });
  }

  return { type: 'finish', isCutOff, usage: { inputTokens, outputTokens: event.usage?.output_tokens ?? null } };
};

/** One translator per answer: Claude tells the input tokens in the first event and the output tokens in the last. */
const createEventTranslator = () => {
  let inputTokens: number | null = null;

  return (event: ClaudeEvent): LlmEvent | null => {
    if (event.type === 'error') {
      throw new UpstreamError({
        message: `Claude stopped: ${event.error?.message ?? 'no reason given'}`,
        status: null
      });
    }

    if (event.type === 'message_start') {
      inputTokens = event.message?.usage.input_tokens ?? null;
    }

    // Thinking comes as deltas of other types (`thinking_delta`, `signature_delta`).
    if (event.type === 'content_block_delta' && event.delta?.type === 'text_delta' && event.delta.text) {
      return { type: 'text', text: event.delta.text };
    }

    if (event.type === 'message_delta') {
      return createFinishEvent({ event, inputTokens });
    }

    return null;
  };
};

export const createClaudeLlm = ({
  apiKey,
  baseUrl = CLAUDE_API_URL,
  silenceTimeoutMs = CLAUDE_SILENCE_TIMEOUT_MS,
  retryDelayMs
}: ClaudeOptions): LlmClient => {
  const streamAnswer = ({ systemPrompt, userPrompt, signal }: LlmPrompt) => {
    const parts = postForStream({
      url: `${baseUrl}/v1/messages`,
      headers: { 'x-api-key': apiKey, 'anthropic-version': CLAUDE_API_VERSION },
      body: {
        model: CLAUDE_LLM_MODEL,
        max_tokens: MAX_OUTPUT_TOKENS,
        system: systemPrompt,
        messages: [{ role: 'user', content: userPrompt }],
        stream: true,
        // The answer is already in the sources, so long thinking would only delay the first word.
        output_config: { effort: 'low' }
      },
      silenceTimeoutMs,
      retryDelayMs,
      signal
    });
    const lines = readLines(parts);
    const rawEvents = readEventData(lines);

    return translateStream({ rawEvents, schema: eventSchema, translateEvent: createEventTranslator() });
  };

  return {
    provider: 'claude',
    model: CLAUDE_LLM_MODEL,
    // For prompts up to 100,000 tokens, December 2026; ours are about 2,500.
    price: { usdPerMillionInputTokens: 0.1, usdPerMillionOutputTokens: 0.5 },
    streamAnswer
  };
};
