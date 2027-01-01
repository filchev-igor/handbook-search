import { buildApp } from '@/app';
import { createEmbedder } from '@/clients/create-embedder';
import { createLlmClient } from '@/clients/create-llm-client';
import type { Config } from '@/config';
import { createAnswerCache } from '@/db/answer-cache';
import { createDatabaseConnection } from '@/db/client';
import { ANSWER_PROMPT_VERSION } from '@/prompts/answer-prompt';
import { createAsk } from '@/services/ask';
import { createCachedAsk } from '@/services/cached-ask';
import { createSearch } from '@/services/search';
import type { AnswerSettings } from '@/utils/build-answer-cache-key';
import { isAnswerCacheEnabled } from '@/utils/is-answer-cache-enabled';

/**
 * Connects the app to its real database and providers; used by the server and by the smoke scripts.
 * Throws a ConfigError when the key of the chosen provider is missing: at start, not at the first search.
 */
export const assembleApp = (config: Config) => {
  const embedder = createEmbedder(config);
  const llm = createLlmClient(config);
  const llmName = { provider: llm.provider, model: llm.model };
  const partLimit = config.ANSWER_PART_LIMIT;
  const relevanceThreshold = config.RELEVANCE_THRESHOLD;
  const databaseConnection = createDatabaseConnection(config.DATABASE_URL);
  const { database } = databaseConnection;
  const search = createSearch({ database, embedder });
  const ask = createAsk({ search, llm, partLimit, relevanceThreshold });
  const cache = createAnswerCache({ database, ttlSeconds: config.ANSWER_CACHE_TTL_SECONDS });

  const answerSettings: AnswerSettings = {
    promptVersion: ANSWER_PROMPT_VERSION,
    llmName,
    embeddingModel: embedder.embeddingModel,
    relevanceThreshold,
    partLimit
  };
  const cachedAsk = createCachedAsk({ ask, cache, answerSettings });
  const app = buildApp({
    allowedHostnames: config.ALLOWED_HOSTNAMES,
    logLevel: config.LOG_LEVEL,
    isUsageExposed: config.EXPOSE_USAGE,
    llmName,
    ping: databaseConnection.ping,
    search,
    ask: isAnswerCacheEnabled(config) ? cachedAsk : ask
  });

  // `app.close()` lets the open requests finish, then closes the pool.
  app.addHook('onClose', async () => {
    await databaseConnection.close();
  });

  return app;
};
