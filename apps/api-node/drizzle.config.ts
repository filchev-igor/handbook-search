// drizzle-kit is used only for `pull` (introspection): Flyway owns the schema, drizzle-kit never migrates.
import { existsSync } from 'node:fs';

import { defineConfig } from 'drizzle-kit';

const ENV_FILE = '../../.env';

// Local runs read the root .env; the CI sets DATABASE_URL itself.
if (!process.env.DATABASE_URL && existsSync(ENV_FILE)) {
  process.loadEnvFile(ENV_FILE);
}

const databaseUrl = process.env.DATABASE_URL;

if (!databaseUrl) {
  throw new Error('DATABASE_URL is missing: drizzle-kit pull reads the schema from that database');
}

export default defineConfig({
  dialect: 'postgresql',
  out: './drizzle',
  dbCredentials: { url: databaseUrl },
  schemaFilter: ['public'],
  // Flyway's own history table is not part of the app schema.
  tablesFilter: ['!flyway_schema_history']
});
