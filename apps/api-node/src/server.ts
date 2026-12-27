// Entry point: `pnpm --filter ./apps/api-node dev` (watch) or `start`.
import { assembleApp } from '@/assemble-app';
import { ConfigError, parseConfig } from '@/config';

const SHUTDOWN_SIGNALS = ['SIGTERM', 'SIGINT'] as const;

const prepareServer = () => {
  try {
    const config = parseConfig(process.env);

    return { config, app: assembleApp(config) };
  } catch (error) {
    if (error instanceof ConfigError) {
      const helpMessage = `${error.message}\nCopy .env.example to .env and fill it in.\n`;

      process.stderr.write(helpMessage);
      process.exit(1);
    }

    throw error;
  }
};

const { config, app } = prepareServer();

// Graceful shutdown: stop taking requests, let the open ones finish, then close the database pool.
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
