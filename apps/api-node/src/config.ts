import { z } from 'zod';

import { isTestDatabaseUrl } from '@/utils/is-test-database-url';

const DEFAULT_API_HOST = '127.0.0.1';
// eslint-disable-next-line unicorn/numeric-separators-style -- a port is an identifier, written as is
const DEFAULT_API_PORT = 3000;
const DEFAULT_ALLOWED_HOSTNAMES = 'localhost 127.0.0.1';
// A name or an IPv4 address without a port. Nginx reads the same setting, where `*`, `~` or `;` would mean something else.
const HOSTNAME_PATTERN = /^[a-z0-9]([a-z0-9.-]*[a-z0-9])?$/;
const DEFAULT_OLLAMA_URL = 'http://127.0.0.1:11434';
const DEFAULT_LARAVEL_API_URL = 'http://127.0.0.1:8000';
const DEFAULT_BACKUP_REPOSITORY = 'filchev-igor/handbook-search-backups';
const REPOSITORY_PATTERN = /^[\w.-]+\/[\w.-]+$/;
const DEFAULT_RELEVANCE_THRESHOLD = 0.65;
// Five parts of at most 400 tokens: about 2,000 tokens of the prompt.
const DEFAULT_ANSWER_PART_LIMIT = 5;
// The highest limit of /api/search, so the evals can read the same parts as the model.
const MAX_ANSWER_PART_LIMIT = 20;
// 24 hours. Ingest and embed empty the cache, so this only limits how long a bad answer repeats.
const DEFAULT_ANSWER_CACHE_TTL_SECONDS = 86_400;
// 30 days: a longer time is more likely a mistake, for example milliseconds.
const MAX_ANSWER_CACHE_TTL_SECONDS = 2_592_000;
const LOG_LEVELS = ['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent'] as const;
// `fake` is for the end-to-end tests: prepared vectors and answers, no network and no cost.
const LLM_PROVIDERS = ['gemini', 'ollama', 'claude', 'fake'] as const;
const EMBEDDING_PROVIDERS = ['gemini', 'ollama', 'fake'] as const;
const EMBEDDING_TEXT_FORMATS = ['heading-content', 'content'] as const;

const splitHostnames = (hostnames: string) => {
  return hostnames.toLowerCase().split(/\s+/).filter(Boolean);
};

const settingsSchema = z.object({
  // Which names this API answers to; every other Host is refused (DNS rebinding, see app.ts).
  ALLOWED_HOSTNAMES: z
    .string()
    .default(DEFAULT_ALLOWED_HOSTNAMES)
    .transform(splitHostnames)
    .pipe(z.array(z.string().regex(HOSTNAME_PATTERN)).min(1)),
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
  // How many parts, at most, /api/ask shows to the model.
  ANSWER_PART_LIMIT: z.coerce.number().int().min(1).max(MAX_ANSWER_PART_LIMIT).default(DEFAULT_ANSWER_PART_LIMIT),
  // How long a finished answer is given again to the same question; 0 turns the cache off.
  ANSWER_CACHE_TTL_SECONDS: z.coerce
    .number()
    .int()
    .min(0)
    .max(MAX_ANSWER_CACHE_TTL_SECONDS)
    .default(DEFAULT_ANSWER_CACHE_TTL_SECONDS),
  // Adds the model and its tokens to the last event of /api/ask. For the evals: an ordinary client does not need them.
  // Also turns the cache off.
  EXPOSE_USAGE: z.stringbool().default(false),
  // Who writes the answers; it does not depend on who makes the vectors.
  LLM_PROVIDER: z.enum(LLM_PROVIDERS).default('gemini'),
  // The keys are optional here, because ingest works without them; createEmbedder and createLlmClient require the key
  // of the chosen provider.
  GEMINI_API_KEY: z.string().trim().optional(),
  ANTHROPIC_API_KEY: z.string().trim().optional(),
  OLLAMA_URL: z.url({ protocol: /^https?$/ }).default(DEFAULT_OLLAMA_URL),
  // Where the evals find the other backend.
  LARAVEL_API_URL: z.url({ protocol: /^https?$/ }).default(DEFAULT_LARAVEL_API_URL),
  // The private GitHub repository for the backups, `owner/name`.
  BACKUP_REPOSITORY: z.string().regex(REPOSITORY_PATTERN).default(DEFAULT_BACKUP_REPOSITORY)
});

export type Config = z.infer<typeof settingsSchema>;

type Environment = Record<string, string | undefined>;

const hasAllowedDatabase = ({ LLM_PROVIDER, EMBEDDING_PROVIDER, DATABASE_URL }: Config) => {
  const hasFakeProvider = LLM_PROVIDER === 'fake' || EMBEDDING_PROVIDER === 'fake';

  return !hasFakeProvider || isTestDatabaseUrl(DATABASE_URL);
};

// `embed` with fake vectors on the main database would replace the real ones, which cost money.
const configSchema = settingsSchema.refine(hasAllowedDatabase, {
  path: ['DATABASE_URL'],
  error: 'a fake provider works only with a database whose name ends with _test'
});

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
