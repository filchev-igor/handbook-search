-- One row per handbook page.
CREATE TABLE documents (
  -- The sequence belongs to the column; ALWAYS refuses a hand-written id, so the sequence never falls behind.
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  -- Path inside the handbook's content folder: the stable key of a page, used by the upsert.
  source_path text NOT NULL,
  url text NOT NULL,
  title text NOT NULL,
  -- SHA-256 of the file and the version of the chunking rules: equal hash means nothing to do.
  content_hash text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT documents_source_path_key UNIQUE (source_path)
);

-- Pieces of a page, small enough to search by meaning.
CREATE TABLE chunks (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  -- A removed page takes its chunks with it.
  document_id bigint NOT NULL REFERENCES documents (id) ON DELETE CASCADE,
  -- Order inside the page, from 0.
  position integer NOT NULL,
  -- "Page > Section > Subsection": all chunks of one section share it.
  heading_path text NOT NULL,
  content text NOT NULL,
  -- Its index starts with document_id, so it also serves the foreign key and "all chunks of a page in order".
  CONSTRAINT chunks_document_id_position_key UNIQUE (document_id, position),
  CONSTRAINT chunks_position_check CHECK (position >= 0)
);
