import type { assembleApp } from '@/assemble-app';
import type { Config } from '@/config';

import { stopApp } from './stop-app';

const SHUTDOWN_SIGNALS = ['SIGTERM', 'SIGINT'] as const;

type ListenOptions = {
  app: ReturnType<typeof assembleApp>;
  config: Config;
};

/** Starts the server. On a signal it takes no new requests, gives the open ones some seconds, then closes the database pool. */
export const listenUntilSignal = async ({ app, config }: ListenOptions) => {
  const shutDown = async (signal: string) => {
    app.log.info({ signal }, 'shutting down');

    try {
      await stopApp({ app });
      process.exit(0);
    } catch (error) {
      app.log.error({ err: error }, 'the shutdown failed');
      process.exit(1);
    }
  };

  for (const signal of SHUTDOWN_SIGNALS) {
    process.once(signal, () => {
      void shutDown(signal);
    });
  }

  await app.listen({ host: config.API_HOST, port: config.API_PORT });

  // The first thing to look at before a question: a real provider costs money, a fake one does not.
  const providersMessage = `providers: embeddings=${config.EMBEDDING_PROVIDER}, answers=${config.LLM_PROVIDER}`;

  app.log.info(providersMessage);
};
