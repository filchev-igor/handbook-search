// Entry point: `pnpm --filter ./apps/api-node dev` (watch) or `start`.
import { buildApp } from '@/app';
import { ConfigError, parseConfig } from '@/config';
import { createDatabaseConnection } from '@/db/client';

const SHUTDOWN_SIGNALS = ['SIGTERM', 'SIGINT'] as const;

const readConfig = () => {
  try {
    return parseConfig(process.env);
  } catch (error) {
    if (error instanceof ConfigError) {
      const helpMessage = `${error.message}\nCopy .env.example to .env and fill it in.\n`;

      process.stderr.write(helpMessage);
      process.exit(1);
    }

    throw error;
  }
};

const config = readConfig();
const databaseConnection = createDatabaseConnection(config.DATABASE_URL);
const app = buildApp({ logLevel: config.LOG_LEVEL, ping: databaseConnection.ping });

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
