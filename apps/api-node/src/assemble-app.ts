import { buildApp } from '@/app';
import { createEmbedder } from '@/clients/create-embedder';
import { createLlmClient } from '@/clients/create-llm-client';
import type { Config } from '@/config';
import { createDatabaseConnection } from '@/db/client';
import { createAsk } from '@/services/ask';
import { createSearch } from '@/services/search';

/**
 * Connects the app to its real database and providers; used by the server and by the smoke scripts.
 * Throws a ConfigError when the key of the chosen provider is missing: at start, not at the first search.
 */
export const assembleApp = (config: Config) => {
  const embedder = createEmbedder(config);
  const llm = createLlmClient(config);
  const databaseConnection = createDatabaseConnection(config.DATABASE_URL);
  const search = createSearch({ database: databaseConnection.database, embedder });
  const ask = createAsk({
    search,
    llm,
    partLimit: config.ANSWER_PART_LIMIT,
    relevanceThreshold: config.RELEVANCE_THRESHOLD
  });
  const app = buildApp({
    allowedHostnames: config.ALLOWED_HOSTNAMES,
    logLevel: config.LOG_LEVEL,
    isUsageExposed: config.EXPOSE_USAGE,
    llmName: { provider: llm.provider, model: llm.model },
    ping: databaseConnection.ping,
    search,
    ask
  });

  // `app.close()` lets the open requests finish, then closes the pool.
  app.addHook('onClose', async () => {
    await databaseConnection.close();
  });

  return app;
};
