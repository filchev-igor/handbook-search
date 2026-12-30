import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { parseEnv } from 'node:util';

import { type ConfigEnv, defineConfig, type ViteUserConfig } from 'vitest/config';

const CONTRACT_TESTS = 'src/**/*.contract.test.ts';
const sourceDirectory = fileURLToPath(new URL('./src', import.meta.url));
const environmentFile = fileURLToPath(new URL('../../.env', import.meta.url));

// Only this one setting is taken from .env: tests never see the main database or any key.
const readTestDatabaseUrl = () => {
  if (process.env.TEST_DATABASE_URL) {
    return process.env.TEST_DATABASE_URL;
  }

  if (!existsSync(environmentFile)) {
    return '';
  }

  const fileContent = readFileSync(environmentFile, 'utf8');

  return parseEnv(fileContent).TEST_DATABASE_URL ?? '';
};

const createConfig = ({ mode }: ConfigEnv): ViteUserConfig => {
  // `pnpm test:contract` runs only the contract test, `pnpm test` everything else: that test needs a running api-laravel.
  const isContractRun = mode === 'contract';

  return {
    resolve: {
      alias: { '@': sourceDirectory }
    },
    test: {
      name: 'api-node',
      environment: 'node',
      include: isContractRun ? [CONTRACT_TESTS] : ['src/**/*.test.ts'],
      exclude: isContractRun ? [] : [CONTRACT_TESTS],
      // The database tests share one test database and clean it: in parallel they would delete each other's rows.
      fileParallelism: false,
      env: { TEST_DATABASE_URL: readTestDatabaseUrl() }
    }
  };
};

export default defineConfig(createConfig);
