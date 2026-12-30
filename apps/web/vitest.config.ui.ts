import { defineConfig } from 'vitest/config';

// Code that needs a DOM: hooks, context and components. A `.test.ts` in `components` has no JSX and runs in `web-unit`.
export default defineConfig({
  resolve: { tsconfigPaths: true },
  test: {
    name: 'web-ui',
    environment: 'jsdom',
    include: ['src/ui/{hooks,context}/**/*.test.{ts,tsx}', 'src/ui/components/**/*.test.tsx'],
    setupFiles: ['src/ui/testSetup.ts']
  }
});
