-- Finished answers, kept for a short time. UNLOGGED: writes skip the crash log (WAL), so they are faster;
-- after a crash PostgreSQL empties the table, which is fine for a cache.
CREATE UNLOGGED TABLE answer_cache (
  -- SHA-256 in hex of everything that changes the answer (contract/openapi.yaml). The question itself is not stored.
  cache_key text PRIMARY KEY,
  answer text NOT NULL,
  is_covered boolean NOT NULL,
  -- [{"title": "...", "url": "..."}], as in the last event of /api/ask.
  sources jsonb NOT NULL,
  expires_at timestamptz NOT NULL,
  CONSTRAINT answer_cache_cache_key_check CHECK (cache_key ~ '^[0-9a-f]{64}$')
);

-- For the cleanup of expired rows.
CREATE INDEX answer_cache_expires_at_idx ON answer_cache (expires_at);
