import { buildApp } from '@/app';
import { createEmbedder } from '@/clients/create-embedder';
import type { Config } from '@/config';
import { createDatabaseConnection } from '@/db/client';
import { createSearch } from '@/services/search';

/**
 * Connects the app to its real database and providers; used by the server and by the smoke scripts.
 * Throws a ConfigError when the key of the chosen provider is missing: at start, not at the first search.
 */
export const assembleApp = (config: Config) => {
  const embedder = createEmbedder(config);
  const databaseConnection = createDatabaseConnection(config.DATABASE_URL);
  const search = createSearch({ database: databaseConnection.database, embedder });
  const app = buildApp({ logLevel: config.LOG_LEVEL, ping: databaseConnection.ping, search });

  // `app.close()` lets the open requests finish, then closes the pool.
  app.addHook('onClose', async () => {
    await databaseConnection.close();
  });

  return app;
};
