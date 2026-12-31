// Used by tests only: the app with fakes instead of its database and providers.
import { buildApp } from '@/app';
import type { Ask } from '@/types/ask';
import type { Search } from '@/types/search';

const LLM_NAME = { provider: 'fake', model: 'fake-model' };

export type App = ReturnType<typeof buildApp>;

type TestAppOptions = {
  allowedHostnames?: string[];
  ping?: () => Promise<void>;
  search?: Search;
  ask?: Ask;
  isUsageExposed?: boolean;
};

let openApps: App[] = [];

const createWorkingPing = () => {
  return async () => {
    // The database answered.
  };
};

const failUnusedService = () => {
  return Promise.reject(new Error('not used here'));
};

/** Without options the database works, and a search or an answer fails with a 500: a test names only what it needs. */
export const createApp = (options: TestAppOptions = {}) => {
  const app = buildApp({
    allowedHostnames: ['localhost', '127.0.0.1'],
    logLevel: 'silent',
    llmName: LLM_NAME,
    ping: createWorkingPing(),
    search: failUnusedService,
    ask: failUnusedService,
    ...options
  });

  openApps.push(app);

  return app;
};

/** For `afterEach`. */
export const closeApps = async () => {
  await Promise.all(openApps.map((app) => app.close()));
  openApps = [];
};
