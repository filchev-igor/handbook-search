export type EmbeddingBatch = {
  /** One vector per text, in the order of the texts. */
  vectors: number[][];
  /** Tokens counted by the provider; null when it does not say. */
  inputTokens: number | null;
};

export type EmbedTextsOptions = {
  texts: string[];
  signal?: AbortSignal | undefined;
};

/** What a provider does: texts in, vectors out. It knows nothing about chunks or questions. */
export type EmbedTexts = (options: EmbedTextsOptions) => Promise<EmbeddingBatch>;

export type EmbeddingDocument = {
  headingPath: string;
  content: string;
};

export type EmbedDocumentsOptions = {
  documents: EmbeddingDocument[];
  signal?: AbortSignal | undefined;
};

export type EmbedQueryOptions = {
  query: string;
  signal?: AbortSignal | undefined;
};

/** How fast we may call a provider. */
export type EmbeddingPace = {
  textsPerMinute: number;
  tokensPerMinute: number;
};

/** How a long run should use a provider. */
export type EmbeddingRunSettings = {
  /** Texts in one call. */
  batchSize: number;
  /** Null for a local model: it has no quota. */
  pace: EmbeddingPace | null;
  /** The price of the paid tier, for the estimate before a run; 0 for a local model. */
  usdPerMillionTokens: number;
};

/** What the rest of the code depends on; the provider behind it is chosen by config. */
export type Embedder = {
  runSettings: EmbeddingRunSettings;
  /** Model, vector size and text format: vectors are comparable only when this value is equal. */
  embeddingModel: string;
  embedDocuments: (options: EmbedDocumentsOptions) => Promise<EmbeddingBatch>;
  embedQuery: (options: EmbedQueryOptions) => Promise<EmbeddingBatch>;
};
