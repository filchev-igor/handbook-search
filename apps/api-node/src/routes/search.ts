import type { FastifyInstance, FastifyRequest } from 'fastify';
import { z } from 'zod';

import { InvalidRequestError } from '@/types/request-errors';
import type { Search } from '@/types/search';
import { createTextSchema } from '@/utils/create-text-schema';

const QUERY_MAX_LENGTH = 500;
const DEFAULT_LIMIT = 5;
const MAX_LIMIT = 20;

// The same rules as components.schemas.SearchRequest in contract/openapi.yaml.
const searchRequestSchema = z.strictObject({
  query: createTextSchema(QUERY_MAX_LENGTH),
  limit: z.int().min(1).max(MAX_LIMIT).default(DEFAULT_LIMIT)
});

type SearchRouteOptions = {
  app: FastifyInstance;
  search: Search;
};

export const registerSearchRoute = ({ app, search }: SearchRouteOptions) => {
  const handleSearchRequest = async (request: FastifyRequest) => {
    const parsedBody = searchRequestSchema.safeParse(request.body);

    if (!parsedBody.success) {
      throw new InvalidRequestError('The search request does not match the contract');
    }

    const { results, usage } = await search(parsedBody.data);

    // Without the query: people may write personal things into it.
    request.log.info({ ...usage, resultCount: results.length }, 'search done');

    return { results };
  };

  app.post('/api/search', handleSearchRequest);
};
