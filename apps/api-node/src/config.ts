import { z } from 'zod';

const DEFAULT_API_HOST = '127.0.0.1';
// eslint-disable-next-line unicorn/numeric-separators-style -- a port is an identifier, written as is
const DEFAULT_API_PORT = 3000;
const LOG_LEVELS = ['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent'] as const;

const configSchema = z.object({
  API_HOST: z.string().min(1).default(DEFAULT_API_HOST),
  API_PORT: z.coerce.number().int().min(1).max(65_535).default(DEFAULT_API_PORT),
  DATABASE_URL: z.url({ protocol: /^postgres(ql)?$/ }),
  LOG_LEVEL: z.enum(LOG_LEVELS).default('info')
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
