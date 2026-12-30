import { assembleApp } from '@/assemble-app';
import type { Config } from '@/config';

const LOCAL_HOST = '127.0.0.1';

export type BackendName = 'node' | 'laravel';

type BackendOptions = {
  backend: BackendName;
  config: Config;
};

/**
 * The address of the backend to ask, over HTTP in both cases, so the times are those of a client.
 * api-node is started here on a free port; api-laravel already runs in Docker, with the settings of `.env`.
 */
export const openBackend = async ({ backend, config }: BackendOptions) => {
  if (backend === 'laravel') {
    return { baseUrl: config.LARAVEL_API_URL, close: () => Promise.resolve() };
  }

  const app = assembleApp({ ...config, LOG_LEVEL: 'warn', EXPOSE_USAGE: true });
  const baseUrl = await app.listen({ host: LOCAL_HOST, port: 0 });

  const close = async () => {
    await app.close();
  };

  return { baseUrl, close };
};
