// `pnpm --filter ./apps/api-node smoke:search "<question>"`: one real search through the whole app, without a server.
// It uses the real database and the real embedder, so every run is one paid call of a few tokens.
import { z } from 'zod';

import { assembleApp } from '@/assemble-app';
import { parseConfig } from '@/config';
import { readErrorReason } from '@/utils/read-error-reason';

const USAGE = 'Usage: pnpm --filter ./apps/api-node smoke:search "<question>"';
const RESULT_LIMIT = 5;
const SCORE_DECIMALS = 3;
const HTTP_OK = 200;

const searchResponseSchema = z.object({
  results: z.array(z.object({ title: z.string(), headingPath: z.string(), score: z.number() }))
});

const runSmokeSearch = async (query: string) => {
  const config = parseConfig(process.env);
  // Only warnings and errors, so the table is easy to read.
  const app = assembleApp({ ...config, LOG_LEVEL: 'warn' });

  try {
    const response = await app.inject({ method: 'POST', url: '/api/search', payload: { query, limit: RESULT_LIMIT } });

    if (response.statusCode !== HTTP_OK) {
      const message = `The API answered ${String(response.statusCode)}: ${response.body}`;

      throw new Error(message);
    }

    const { results } = searchResponseSchema.parse(response.json());
    const rows = results.map(({ title, headingPath, score }) => {
      return { title, headingPath, score: score.toFixed(SCORE_DECIMALS) };
    });

    console.table(rows);
  } finally {
    await app.close();
  }
};

const [query] = process.argv.slice(2);

if (!query) {
  console.error(USAGE);
  process.exit(1);
}

try {
  await runSmokeSearch(query);
} catch (error) {
  const reason = readErrorReason(error);

  console.error('Smoke search failed:', reason);
  process.exit(1);
}
