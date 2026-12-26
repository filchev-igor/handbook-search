-- pgvector adds the vector column types, distance operators (<=>, <->, <#>) and the HNSW index.
-- IF NOT EXISTS is fine for an extension: it may be installed already in a managed database.
CREATE EXTENSION IF NOT EXISTS vector;
