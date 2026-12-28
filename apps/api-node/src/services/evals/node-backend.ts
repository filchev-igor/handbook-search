import { z } from 'zod';

import type { assembleApp } from '@/assemble-app';

// The highest limit of the contract: the report then also shows a page that was missed by a little.
const SEARCH_LIMIT = 20;
const HTTP_OK = 200;

const searchResponseSchema = z.object({
  results: z.array(z.object({ url: z.string(), content: z.string(), score: z.number() }))
});

type App = ReturnType<typeof assembleApp>;

/** Asks api-node over its HTTP contract, inside this process: the same answers as a running server gives. */
export const createNodeSearch = (app: App) => {
  return async (question: string) => {
    const response = await app.inject({
      method: 'POST',
      url: '/api/search',
      payload: { query: question, limit: SEARCH_LIMIT }
    });

    if (response.statusCode !== HTTP_OK) {
      const message = `The API answered ${String(response.statusCode)}: ${response.body}`;

      throw new Error(message);
    }

    return searchResponseSchema.parse(response.json()).results;
  };
};
