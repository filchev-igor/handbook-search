import { type Config, ConfigError } from '@/config';
import type { LlmClient } from '@/types/llm';

import { createClaudeLlm } from './claude-llm';
import { createFakeLlm } from './fake-llm';
import { createGeminiLlm } from './gemini-llm';
import { createOllamaLlm } from './ollama-llm';

type LlmConfig = Pick<Config, 'LLM_PROVIDER' | 'GEMINI_API_KEY' | 'ANTHROPIC_API_KEY' | 'OLLAMA_URL'>;

/** Picks the provider from the config; throws a ConfigError when its key is missing. */
export const createLlmClient = ({
  LLM_PROVIDER,
  GEMINI_API_KEY,
  ANTHROPIC_API_KEY,
  OLLAMA_URL
}: LlmConfig): LlmClient => {
  if (LLM_PROVIDER === 'fake') {
    return createFakeLlm();
  }

  if (LLM_PROVIDER === 'ollama') {
    return createOllamaLlm({ baseUrl: OLLAMA_URL });
  }

  if (LLM_PROVIDER === 'claude') {
    if (!ANTHROPIC_API_KEY) {
      throw new ConfigError('Invalid configuration:\n  ANTHROPIC_API_KEY: required when LLM_PROVIDER is claude');
    }

    return createClaudeLlm({ apiKey: ANTHROPIC_API_KEY });
  }

  if (!GEMINI_API_KEY) {
    throw new ConfigError('Invalid configuration:\n  GEMINI_API_KEY: required when LLM_PROVIDER is gemini');
  }

  return createGeminiLlm({ apiKey: GEMINI_API_KEY });
};
