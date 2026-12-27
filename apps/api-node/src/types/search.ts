export type SearchRequest = {
  query: string;
  limit: number;
  signal?: AbortSignal | undefined;
};

/** One item of the answer, as in contract/openapi.yaml (components.schemas.SearchResult). */
export type SearchResult = {
  title: string;
  url: string;
  headingPath: string;
  content: string;
  score: number;
};

/** For the log only: what the search used and how long it took. */
export type SearchUsage = {
  embeddingModel: string;
  inputTokens: number | null;
  embeddingMs: number;
  databaseMs: number;
};

export type SearchOutcome = {
  results: SearchResult[];
  usage: SearchUsage;
};

export type Search = (request: SearchRequest) => Promise<SearchOutcome>;
