import { defineConfig } from 'vitest/config';

// Code without a DOM: pure functions and the API client.
export default defineConfig({
  resolve: { tsconfigPaths: true },
  test: {
    name: 'web-unit',
    environment: 'node',
    include: ['src/ui/{api,utils}/**/*.test.ts']
  }
});
