import { z } from 'zod';

const DEFAULT_API_HOST = '127.0.0.1';
// eslint-disable-next-line unicorn/numeric-separators-style -- a port is an identifier, written as is
const DEFAULT_API_PORT = 3000;
const DEFAULT_OLLAMA_URL = 'http://127.0.0.1:11434';
const DEFAULT_RELEVANCE_THRESHOLD = 0.65;
const LOG_LEVELS = ['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent'] as const;
const LLM_PROVIDERS = ['gemini', 'ollama', 'claude'] as const;
const EMBEDDING_PROVIDERS = ['gemini', 'ollama'] as const;
const EMBEDDING_TEXT_FORMATS = ['heading-content', 'content'] as const;

const configSchema = z.object({
  API_HOST: z.string().min(1).default(DEFAULT_API_HOST),
  API_PORT: z.coerce.number().int().min(1).max(65_535).default(DEFAULT_API_PORT),
  DATABASE_URL: z.url({ protocol: /^postgres(ql)?$/ }),
  LOG_LEVEL: z.enum(LOG_LEVELS).default('info'),
  EMBEDDING_PROVIDER: z.enum(EMBEDDING_PROVIDERS).default('gemini'),
  // What a chunk's vector is made of: the path of its headings and its text, or the text alone.
  EMBEDDING_TEXT_FORMAT: z.enum(EMBEDDING_TEXT_FORMATS).default('heading-content'),
  // The lowest score (cosine similarity) of a part that /api/ask shows to the model. It fits one embedding model and text
  // format. Above 0, because an empty setting is read as 0 and would let everything through.
  RELEVANCE_THRESHOLD: z.coerce.number().gt(0).max(1).default(DEFAULT_RELEVANCE_THRESHOLD),
  // Who writes the answers; it does not depend on who makes the vectors.
  LLM_PROVIDER: z.enum(LLM_PROVIDERS).default('gemini'),
  // The keys are optional here, because ingest works without them; createEmbedder and createLlmClient require the key
  // of the chosen provider.
  GEMINI_API_KEY: z.string().trim().optional(),
  ANTHROPIC_API_KEY: z.string().trim().optional(),
  OLLAMA_URL: z.url({ protocol: /^https?$/ }).default(DEFAULT_OLLAMA_URL)
});

export type Config = z.infer<typeof configSchema>;

type Environment = Record<string, string | undefined>;

export class ConfigError extends Error {
  override name = 'ConfigError';
}

/**
 * Reads the settings from the environment once, at start.
 * Throws a ConfigError that names every missing or wrong setting (never its value, which may be a secret).
 */
export const parseConfig = (environment: Environment): Config => {
  const parsed = configSchema.safeParse(environment);

  if (!parsed.success) {
    const problems = parsed.error.issues.map((issue) => `${issue.path.join('.')}: ${issue.message}`);
    const message = `Invalid configuration:\n  ${problems.join('\n  ')}`;

    throw new ConfigError(message);
  }

  return parsed.data;
};
