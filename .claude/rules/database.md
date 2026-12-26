---
paths:
  - "db/**"
  - "apps/api-node/src/db/**"
  - "apps/api-laravel/app/Models/**"
---

# SQL and database rules

## Queries
- Values go to the database as parameters (prepared statements, the ORM, a tagged `sql` template, `?` bindings). Never build SQL by string concatenation with input. Names of tables or columns from input only through a fixed allow list.
- Multi-step writes that belong together run in one transaction.
- Upserts (`INSERT ... ON CONFLICT`) on a unique key make repeated runs idempotent.
- Indexes for the columns used in `WHERE`, `JOIN` and `ORDER BY`; a new important query is checked once with `EXPLAIN ANALYZE` and the result noted in `docs/decisions.md`.
- For each new query written through an ORM, show me once the SQL it sends, so I learn SQL and not only the ORM.

## Keys
- In SQL migrations (Flyway or plain SQL) a primary key is `id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY` (standard SQL; the sequence belongs to the column, and `ALWAYS` refuses a hand-written `id`, so the sequence never falls behind). A row with a fixed `id` in seeds or tests uses `OVERRIDING SYSTEM VALUE`. Not `serial` / `bigserial`, explain the difference the first time.
- A foreign key is `bigint` (never `bigserial`), with `REFERENCES` and an index on it.
- When a framework owns the migrations (Laravel `$table->id()`, an ORM generator), keep the framework's default unless there is a reason, noted in `docs/decisions.md`.
- The new `id` comes back from the insert itself (`INSERT ... RETURNING id`), not from a second query.

## Migrations
- A migration that ran is never edited; a change is a new migration. Destructive changes (drop a column, change a type) are shown to me first.
- (if the project uses Flyway) The schema changes only through `db/migrations/V<n>__<description>.sql` (two underscores), plain SQL, applied in order and recorded in `flyway_schema_history` (explain it the first time). Flyway checks checksums, so an applied file must not change. `CREATE EXTENSION IF NOT EXISTS` is fine; tables and indexes are created without `IF NOT EXISTS`, because a silent skip would hide a mistake. Never run `flyway clean` or `flyway repair`.

## pgvector (if the project uses vector search)
- The vector size is a named constant that matches the embedding model; a model change needs a migration and a re-embed.
- The vector size must fit the index: check the current pgvector limit for HNSW on the chosen type (`vector`, `halfvec`) in its documentation before the migration. A model whose default size is larger is asked for a smaller output size, if it supports one; otherwise propose `halfvec` or another model.
- Each row with a vector also stores the embedding model name (and its size), so vectors of different models are never compared and a re-embed knows what to redo.
- An HNSW index with the operator class that matches the distance (`vector_cosine_ops` with `<=>` for cosine); the choice goes to `docs/decisions.md`.

## Tests
- Database tests use a separate test database (migrated the same way as dev, or SQLite in memory when the project allows it), never the dev data; each test cleans its own data.
