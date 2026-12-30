import { defineConfig } from 'vitest/config';

// Code without a DOM: pure functions (also the `utils.ts` of a component) and the API client.
export default defineConfig({
  resolve: { tsconfigPaths: true },
  test: {
    name: 'web-unit',
    environment: 'node',
    include: ['src/ui/{api,utils,components}/**/*.test.ts']
  }
});
