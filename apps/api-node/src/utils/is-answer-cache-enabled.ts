import type { Config } from '@/config';

type CacheSettings = Pick<Config, 'ANSWER_CACHE_TTL_SECONDS' | 'EXPOSE_USAGE' | 'LLM_PROVIDER' | 'EMBEDDING_PROVIDER'>;

/** Evals (EXPOSE_USAGE) measure the model and not the cache, and a prepared answer of a fake must never be stored. */
export const isAnswerCacheEnabled = (settings: CacheSettings) => {
  const hasFakeProvider = settings.LLM_PROVIDER === 'fake' || settings.EMBEDDING_PROVIDER === 'fake';

  return settings.ANSWER_CACHE_TTL_SECONDS > 0 && !settings.EXPOSE_USAGE && !hasFakeProvider;
};
