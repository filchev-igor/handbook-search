// Entry point: `pnpm --filter ./apps/api-node dev` (watch) or `start`.
import { buildApp } from '@/app';
import { createEmbedder } from '@/clients/create-embedder';
import { ConfigError, parseConfig } from '@/config';
import { createDatabaseConnection } from '@/db/client';
import { createSearch } from '@/services/search';

const SHUTDOWN_SIGNALS = ['SIGTERM', 'SIGINT'] as const;

const readSettings = () => {
  try {
    const config = parseConfig(process.env);

    // Here, not at the first search: a missing key of the provider stops the start with a clear message.
    return { config, embedder: createEmbedder(config) };
  } catch (error) {
    if (error instanceof ConfigError) {
      const helpMessage = `${error.message}\nCopy .env.example to .env and fill it in.\n`;

      process.stderr.write(helpMessage);
      process.exit(1);
    }

    throw error;
  }
};

const { config, embedder } = readSettings();
const databaseConnection = createDatabaseConnection(config.DATABASE_URL);
const search = createSearch({ database: databaseConnection.database, embedder });
const app = buildApp({ logLevel: config.LOG_LEVEL, ping: databaseConnection.ping, search });

// Graceful shutdown: stop taking requests, let the open ones finish, then close the pool.
app.addHook('onClose', async () => {
  await databaseConnection.close();
});

const shutDown = async (signal: string) => {
  app.log.info({ signal }, 'shutting down');
  await app.close();
  process.exit(0);
};

for (const signal of SHUTDOWN_SIGNALS) {
  process.once(signal, () => {
    void shutDown(signal);
  });
}

await app.listen({ host: config.API_HOST, port: config.API_PORT });
