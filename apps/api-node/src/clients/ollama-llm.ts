import { z } from 'zod';

import type { LlmClient, LlmEvent, LlmPrompt } from '@/types/llm';
import { readLines } from '@/utils/read-lines';

import { MAX_OUTPUT_TOKENS, translateStream } from './llm-stream';
import { postForStream } from './post-for-stream';
import { UpstreamError } from './upstream-error';

export const OLLAMA_LLM_MODEL = 'qwen3.5:4b';
// Long on purpose: a CPU reads the whole prompt before the first word, and the first call also loads the model.
const OLLAMA_SILENCE_TIMEOUT_MS = 300_000;
// The prompt and the answer together. Ollama cuts a longer prompt silently, so the limit is far above our prompt.
const OLLAMA_CONTEXT_TOKENS = 8_192;

const eventSchema = z.object({
  message: z.object({ content: z.string() }).optional(),
  done: z.boolean().optional(),
  done_reason: z.string().optional(),
  prompt_eval_count: z.number().int().optional(),
  eval_count: z.number().int().optional(),
  error: z.string().optional()
});

type OllamaEvent = z.infer<typeof eventSchema>;

type OllamaOptions = {
  baseUrl: string;
  silenceTimeoutMs?: number | undefined;
  retryDelayMs?: number | undefined;
};

const translateEvent = (event: OllamaEvent): LlmEvent | null => {
  if (event.error !== undefined) {
    throw new UpstreamError({ message: `Ollama stopped: ${event.error}`, status: null });
  }

  if (event.done) {
    return {
      type: 'finish',
      isCutOff: event.done_reason === 'length',
      usage: { inputTokens: event.prompt_eval_count ?? null, outputTokens: event.eval_count ?? null }
    };
  }

  if (event.message?.content) {
    return { type: 'text', text: event.message.content };
  }

  return null;
};

export const createOllamaLlm = ({
  baseUrl,
  silenceTimeoutMs = OLLAMA_SILENCE_TIMEOUT_MS,
  retryDelayMs
}: OllamaOptions): LlmClient => {
  const url = new URL('/api/chat', baseUrl).href;

  const streamAnswer = ({ systemPrompt, userPrompt, signal }: LlmPrompt) => {
    const parts = postForStream({
      url,
      body: {
        model: OLLAMA_LLM_MODEL,
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: userPrompt }
        ],
        stream: true,
        // Thinking would take minutes on a CPU.
        think: false,
        options: { num_ctx: OLLAMA_CONTEXT_TOKENS, num_predict: MAX_OUTPUT_TOKENS }
      },
      silenceTimeoutMs,
      retryDelayMs,
      signal
    });
    // Not SSE: Ollama sends one JSON object per line.
    const rawEvents = readLines(parts);

    return translateStream({ rawEvents, schema: eventSchema, translateEvent });
  };

  return {
    provider: 'ollama',
    model: OLLAMA_LLM_MODEL,
    price: { usdPerMillionInputTokens: 0, usdPerMillionOutputTokens: 0 },
    streamAnswer
  };
};
