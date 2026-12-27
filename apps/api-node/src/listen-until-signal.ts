import type { assembleApp } from '@/assemble-app';
import type { Config } from '@/config';

const SHUTDOWN_SIGNALS = ['SIGTERM', 'SIGINT'] as const;

type ListenOptions = {
  app: ReturnType<typeof assembleApp>;
  config: Config;
};

/** Starts the server. On a signal it takes no new requests, lets the open ones finish, then closes the database pool. */
export const listenUntilSignal = async ({ app, config }: ListenOptions) => {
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
};
