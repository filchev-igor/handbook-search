import { UpstreamError } from '@/clients/upstream-error';
import { findNearestChunks } from '@/db/chunk-search';
import type { Database } from '@/db/document-store';
import type { Embedder } from '@/types/embedder';
import { SearchUnavailableError } from '@/types/request-errors';
import type { Search, SearchRequest } from '@/types/search';

// All attempts together: a person waits for this answer, so it is far shorter than the limit of one attempt.
const QUERY_EMBEDDING_TIMEOUT_MS = 10_000;

type SearchDependencies = {
  database: Database;
  embedder: Embedder;
  embeddingTimeoutMs?: number;
};

type QueryOptions = {
  embedder: Embedder;
  query: string;
  timeoutMs: number;
  signal: AbortSignal | undefined;
};

const embedQuery = async ({ embedder, query, timeoutMs, signal }: QueryOptions) => {
  const deadline = AbortSignal.timeout(timeoutMs);
  const querySignal = signal ? AbortSignal.any([signal, deadline]) : deadline;

  try {
    const { vectors, inputTokens } = await embedder.embedQuery({ query, signal: querySignal });
    const [queryVector] = vectors;

    if (!queryVector) {
      throw new UpstreamError({ message: 'The provider returned no vector', status: null });
    }

    return { queryVector, inputTokens };
  } catch (error) {
    // The client left: that is not a failure of the provider.
    signal?.throwIfAborted();

    const isProviderFailure = error instanceof UpstreamError || deadline.aborted;

    if (isProviderFailure) {
      throw new SearchUnavailableError('The query could not be embedded', { cause: error });
    }

    throw error;
  }
};

/** Connects the search to its database and embedder; the route gets only the finished function. */
export const createSearch = ({
  database,
  embedder,
  embeddingTimeoutMs = QUERY_EMBEDDING_TIMEOUT_MS
}: SearchDependencies): Search => {
  const { embeddingModel } = embedder;

  return async ({ query, limit, signal }: SearchRequest) => {
    const startedAt = performance.now();
    const { queryVector, inputTokens } = await embedQuery({ embedder, query, timeoutMs: embeddingTimeoutMs, signal });
    const embeddedAt = performance.now();
    const results = await findNearestChunks({ database, queryVector, embeddingModel, limit });
    const embeddingMs = embeddedAt - startedAt;
    const databaseMs = performance.now() - embeddedAt;

    return {
      results,
      usage: {
        embeddingModel,
        inputTokens,
        embeddingMs: Math.round(embeddingMs),
        databaseMs: Math.round(databaseMs)
      }
    };
  };
};
