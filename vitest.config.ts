import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    projects: ['apps/api-node', 'apps/web/vitest.config.unit.ts', 'apps/web/vitest.config.ui.ts']
  }
});
