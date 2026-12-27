import { defineConfig } from 'vitest/config';

// Code that needs a DOM: hooks, context and components.
export default defineConfig({
  resolve: { tsconfigPaths: true },
  test: {
    name: 'web-ui',
    environment: 'jsdom',
    include: ['src/ui/{hooks,context,components}/**/*.test.{ts,tsx}'],
    setupFiles: ['src/ui/testSetup.ts']
  }
});
