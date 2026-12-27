import { defineConfig, devices } from '@playwright/test';

// Other ports than in development, so the tests never talk to a server with real providers.
const API_URL = 'http://127.0.0.1:3100';
const WEB_URL = 'http://localhost:5174';
const SERVER_START_TIMEOUT_MS = 60_000;

export default defineConfig({
  testDir: 'e2e',
  // A flaky test is fixed, not repeated.
  retries: 0,
  forbidOnly: Boolean(process.env.CI),
  reporter: 'list',
  use: { baseURL: WEB_URL, trace: 'retain-on-failure' },
  projects: [{ name: 'chromium', use: devices['Desktop Chrome'] }],
  webServer: [
    {
      name: 'api',
      command: 'pnpm start:e2e ../web/e2e/handbook/content/handbook/support',
      cwd: '../api-node',
      url: `${API_URL}/api/health`,
      reuseExistingServer: false,
      timeout: SERVER_START_TIMEOUT_MS,
      // Lets the server empty the test database; without it Playwright kills the process at once.
      gracefulShutdown: { signal: 'SIGTERM', timeout: 5_000 }
    },
    {
      name: 'web',
      // The built page, as in production, not the dev server.
      command: 'pnpm exec vite build && pnpm exec vite preview --port 5174 --strictPort',
      url: WEB_URL,
      reuseExistingServer: false,
      timeout: SERVER_START_TIMEOUT_MS,
      env: { PROXY_API_URL: API_URL, VITE_API_BASE_URL: '' }
    }
  ]
});
