-- A vector for each chunk, made after the ingest by a separate command.
ALTER TABLE chunks
  -- NULL means "not embedded yet". 768 fits both models and the HNSW limit of pgvector for `vector` (2,000).
  ADD COLUMN embedding vector(768),
  -- Model, vector size and text format, for example gemini-embedding-2/768/heading-content-v1:
  -- only vectors with the same value can be compared, so every search filters by it.
  ADD COLUMN embedding_model text,
  -- Both or none: a vector without its model could be compared with vectors of another one.
  ADD CONSTRAINT chunks_embedding_model_check CHECK ((embedding IS NULL) = (embedding_model IS NULL));

-- HNSW: a graph of near vectors for a fast approximate search. vector_cosine_ops serves the operator <=>.
CREATE INDEX chunks_embedding_idx ON chunks USING hnsw (embedding vector_cosine_ops);
