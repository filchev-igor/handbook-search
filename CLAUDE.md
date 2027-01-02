# Project rules: Handbook Search

General rules (workflow, code style, checks, git) live in `.claude/rules/`: `workflow.md`, `code-style.md`, `quality.md` always apply; the others apply to their folders. This file holds only what is special to this project.

Handbook Search: ask questions about a company handbook and get answers grounded in its pages, with links to the sources.
Data: the public GitLab Handbook (markdown, https://gitlab.com/gitlab-com/content-sites/handbook).
The same API is built twice, in Node.js and in Laravel, over one shared PostgreSQL database whose schema is managed by Flyway; one React app works with either backend.
Portfolio project: backend (Node.js and PHP), AI engineering (RAG, streaming, evals), frontend (React, Tailwind, UX) and DevOps (Docker, CI, deploy).

## This project
- Repository: `filchev-igor/handbook-search`, public. Branch prefix: `HS`.
- Code, comments, names, commits, branches, PRs, `README.md` and `docs/` are in English.
- Decisions go to `docs/decisions.md`; eval numbers go to `evals/reports/`.
- Checks before a PR: `pnpm check`, `pnpm lint`, `pnpm format:check`; when Laravel changed, also Pint, PHPStan and PHPUnit (commands below).

## Layout and stack
```
db/migrations/      Flyway SQL migrations: the only place where the schema changes
apps/api-node/      Node.js (current LTS), TypeScript strict (ESM), Fastify, zod, Drizzle (query builder + `sql` for complex queries)
                    runs ingest and embeddings (writes data); serves /api/search and /api/ask
apps/api-laravel/   PHP and Laravel (current stable), Eloquent models (read only) + `DB::select` with bindings for vector search; serves the same /api/search and /api/ask
apps/web/           React + Vite + TypeScript, TanStack Query, Tailwind CSS
contract/           openapi.yaml: endpoints, request and response shapes, the SSE event format
evals/              one question set, run against either backend; reports in evals/reports/
docs/decisions.md   the table of decisions
docker-compose.yml  development: Postgres + pgvector, Flyway, Ollama, Laravel (Node and web run in WSL)
compose.production.yml  the whole app from finished images; profiles choose the backend
```
- Schema: Flyway applies `db/migrations/V<n>__<description>.sql` in order and records them in `flyway_schema_history`. `afterMigrate__reader_role.sql` runs after every `migrate` and gives `handbook_reader`, the role of both APIs in production, its rights: a new table must be named there (decision 129). Neither backend creates or changes tables. After a migration, the Drizzle schema in `apps/api-node/src/db/schema.ts` is regenerated with `drizzle-kit pull` (introspection), never written by hand and never migrated by drizzle-kit.
- Data: only `api-node` writes documents, chunks and embeddings. `api-laravel` reads them through Eloquent models over the existing tables (no Laravel migrations); its cache and sessions use the `array` or `file` driver. The one table both backends write is `answer_cache` (decision 128), by the rules of `x-answer-cache` in the contract.
- Versions: the current LTS of Node, the current stable PostgreSQL, Laravel and PHP, checked when each app is created and written to `docs/decisions.md`.
- Contract: both backends follow `contract/openapi.yaml` exactly; an API change is a change to the contract first, then to both backends.
- LLM and embeddings are behind provider interfaces, chosen by config (`LLM_PROVIDER`, `EMBEDDING_PROVIDER`): `ollama` (local, free, in Docker), `gemini` (free tier of the Gemini API), `claude` (paid Claude API, optional). Development runs on the free providers; both backends use the same provider and model, so the comparison is fair.
- Development: Postgres and Flyway in Docker; Node runs in WSL; Laravel runs in its Docker service (no PHP on the host).

## Commands
Scripts are created in the stage named in brackets; until then they do not exist.
- database and migrations: `docker compose up -d db` (stage 2), `docker compose run --rm flyway migrate` (stage 2), `docker compose run --rm flyway info`
- Drizzle schema after a migration: `pnpm --filter ./apps/api-node db:pull` (stage 2)
- Node and web: `pnpm install --frozen-lockfile`; `pnpm check` (types + tests), `pnpm lint`, `pnpm format`, `pnpm format:check` (stage 2)
- ingest and embed: `pnpm --filter ./apps/api-node ingest <folder>` (stage 3); `pnpm --filter ./apps/api-node embed` (stage 4, may cost money)
- backup: made by itself after `ingest`, `embed` and `evals` that changed something; by hand `pnpm backup`; `pnpm restore:backup [<backup>] --database <name>` into a missing or empty database (stage 10, decision 130)
- evals: `pnpm evals --backend node|laravel` (stage 7, costs money)
- Laravel (stage 8): `docker compose run --rm api-laravel vendor/bin/phpunit`, `docker compose run --rm --no-deps api-laravel vendor/bin/pint`, `docker compose run --rm --no-deps api-laravel vendor/bin/phpstan analyse --memory-limit=1G`
- the whole app with one backend: `docker compose -f compose.production.yml --profile node up -d` or `--profile laravel` (stage 10; README.md, "Production layout"). In development only Laravel runs in Docker: `docker compose --profile laravel up`
- deploy or rollback: `BACKEND=node docker/deploy.sh <SHA>` (stage 11; README.md, "Runbook"); its check: `BACKEND=node node --test docker/check-deploy.js`
- dev servers (`pnpm dev ...`, `docker compose up` without `-d`): I run them in separate terminals; never start them in the session.

## Architecture
```
GitLab Handbook (markdown)
   │  stage 3: ingest in api-node (Node streams, chunking, content hash)
   ▼
documents, chunks ──stage 4: embeddings (api-node)──▶ chunks.embedding (pgvector, HNSW)
   (tables created by Flyway)                               │ shared database
User question ─▶ POST /api/ask (api-node or api-laravel) ───┘
                      │  embed the question, retrieve top-k, build context, call the LLM, stream tokens (SSE)
                      ▼
               answer + sources ─▶ React UI (stage 6, design in stage 9)

stage 7: evals · stage 8: Laravel API, evals on both · stage 9: design · stage 10: production · stage 11: deploy
```
- This is a monolith with two interchangeable implementations of one API, not microservices. When we make an architecture choice that an interviewer could question (one repository, a shared database, Flyway, no microservices, the SSE format, caching), add a question about it to `interview/questions.js` with the reason and the alternative we turned down.

## Where code goes
Use only these locations; create a folder when its first file appears. Web folders are described in `.claude/rules/react.md`.

| What | Where |
| --- | --- |
| Schema migrations | `db/migrations/V<n>__<description>.sql` |
| API contract | `contract/openapi.yaml` |
| Node routes (thin) | `apps/api-node/src/routes/` |
| Node business logic | `apps/api-node/src/services/` |
| Node external clients (LLM, embedder) behind types | `apps/api-node/src/clients/` |
| Node prompts | `apps/api-node/src/prompts/` |
| Node database access, generated Drizzle schema | `apps/api-node/src/db/` |
| Node CLI scripts (ingest, embed, evals) | `apps/api-node/src/scripts/` |
| Node pure helpers | `apps/api-node/src/utils/` |
| Node types used in several modules | `apps/api-node/src/types/` |
| Node config (env parsed with zod) | `apps/api-node/src/config.ts` |
| Laravel controllers, requests, services, contracts, models | `apps/api-laravel/app/Http/Controllers/`, `app/Http/Requests/`, `app/Services/`, `app/Contracts/`, `app/Models/` |
| Laravel prompts | `apps/api-laravel/resources/prompts/` |
| Laravel tests | `apps/api-laravel/tests/Feature/`, `tests/Unit/` |
| Web app | `apps/web/src/` (see `.claude/rules/react.md`) |
| Eval dataset and reports | `evals/`, `evals/reports/` |
| Docker | `docker-compose.yml` (development), `compose.production.yml`, `apps/*/Dockerfile`, `db/Dockerfile`; `docker/`: `deploy.sh` and the checks of the production images |
| CI and deploy | `.github/workflows/` |

## Risky cases to test first
1. Re-ingest is idempotent: an unchanged page is skipped, a changed page replaces its chunks, a removed page is deleted with its chunks; a run stopped in the middle leaves no half-written document.
2. Embeddings: the vector size matches the column and fits the pgvector HNSW limit; each vector stores its model name; a changed model means re-embedding, never mixing models in one search.
3. Outside calls (embedder, LLM): time limits, retries with backoff only on 429 and 5xx, free-tier rate limits respected, no repeat of a non-idempotent write.
4. `/api/ask`: below the relevance threshold the answer is "not covered"; handbook text is treated as data (prompt injection); the upstream request stops when the client disconnects; the stream always ends with the sources or one error event.
5. Contract drift: both backends return the same shapes and SSE events for the same request.
6. Migrations: an applied Flyway file never changes; a new migration runs on a database that already has data.
7. Cost: a run that may cost money or quota prints its estimate and waits for my OK.

## Stages
In order; each stage is one PR or a short series of PRs with one goal each. The flow of a stage (plan, branch, PR, CI, merge) is in `.claude/rules/workflow.md`.

1. Project setup from the template (`setup.md`).
2. Setup: pnpm workspaces (`pnpm-workspace.yaml` with `apps/api-node`, `apps/web`; `"packageManager": "pnpm@12.30.1"` in the root `package.json` to pin the pnpm version; `.npmrc` with `engine-strict=true`; `pnpm-lock.yaml` committed), TypeScript strict, Prettier, ESLint (see `.claude/rules/eslint.md`), Vitest, `.gitattributes`, `engines` in `package.json`, `docker-compose.yml` with Postgres + pgvector (`pgvector/pgvector` image, named volume, healthcheck) and Flyway (official image, `db/migrations` mounted), `V1__enable_vector.sql`, Drizzle with `drizzle-kit pull`, `GET /api/health` that checks the database, `contract/openapi.yaml` with `/api/health`, `.env.example`, `docs/decisions.md` with the first decisions (stack, shared database, Flyway, squash merge) and the architecture: why one monolith per backend and not microservices (one domain, small load, one developer; what would make me split it, for example ingest moved to a worker with a queue), why two backends behind one contract, why one shared database with Flyway as the only schema owner, why pnpm and not npm (workspaces, strict dependencies, faster installs), the Vite version (at or above the fixed release of its line for CVE-2026-140097 and any newer advisory), GitHub Actions: Flyway migrate on a Postgres service container, then lint, format check, types and tests on every PR and on push to `main`, with the Node version from `engines` and pnpm from `packageManager` (`pnpm/action-setup`), dependencies installed with `pnpm install --frozen-lockfile`, then `pnpm audit --audit-level=high`.
3. Ingest: `V2__documents_and_chunks.sql`; a CLI that reads handbook markdown with Node streams (explain why not `readFile` of everything), parses frontmatter and title, builds the public URL; propose 2–3 chunking options with tradeoffs and wait for my pick; a content hash makes re-ingest idempotent (unchanged pages skipped, removed pages deleted); one handbook section first. Tests for chunking, the URL and the hash.
4. Embeddings and search: an `ollama` service in compose (official image, named volume for models, `127.0.0.1` only); an `Embedder` type with two implementations: Ollama (local model, free, the default) and Gemini (free tier). Propose 2–3 embedding models with quality, vector size, speed on my laptop (CPU only, 24 GB RAM) and cost; wait for my pick. A migration with the vector column and the HNSW index (explain the distance operator). The vector size must fit pgvector's HNSW limit for the column type (check the current limit in the pgvector docs): for Gemini, request a smaller output size (for example 768) instead of the default; next to each vector store the embedding model name, and say that changing the model means re-embedding every chunk. Before the first full run, print the estimated tokens and cost and wait for my OK. Batches, retries with backoff on 429 and 5xx. `POST /api/search` in the contract and in api-node; `EXPLAIN ANALYZE` once, noted in `docs/decisions.md`. Tests with a fake embedder.
5. Answer: an `LlmClient` type with three implementations, chosen by `LLM_PROVIDER`: Gemini (free tier, the default for development), Ollama (a small local model; slow on CPU, but free and offline) and Claude (paid, optional, used only when I add credit). All three stream tokens. `POST /api/ask` in the contract (with the SSE event format) and in api-node: retrieve, build the context, call the configured LLM, stream tokens with SSE; the stream ends with the source pages. Below a relevance threshold, say the handbook does not cover the question. Handbook text is data, never instructions. Abort the upstream request when the client disconnects. Log tokens, cost and latency per request. Tests with a fake LLM client.
6. Web (functional): a simple working page with Tailwind and TanStack Query: question box, streamed answer, sources with links, loading, error and "not covered" states, cancel on a new question; the API base URL from config. No visual polish yet. Check it in the browser and say what was checked. Then 3–5 end-to-end tests with Playwright (a new package: ask me first, manual step 5): the streamed answer with sources, the "not covered" answer, a server error with retry, cancel in the middle of an answer. They run against a fake LLM (`LLM_PROVIDER=fake` with prepared answers) and a small test set of documents, so they cost no API money and give the same result every time; the CI runs them on every PR.
7. Evals: 30–50 questions in `evals/` (expected page and key facts) plus 5–10 the handbook does not cover; I review the dataset first. A script with `--backend node|laravel` (the provider comes from `LLM_PROVIDER`) that respects free-tier rate limits (throttling, resume after a stop): retrieval hit rate at 5, answer correctness (LLM-as-judge), correct refusals, average cost and latency. Experiment with the chunk size: 200, 400 and 800 tokens (`CHUNK_SIZE_TOKENS` in `apps/api-node/src/utils/chunk-page.ts`; each size needs a new ingest and embed run), compared by hit rate at 5; the best one stays. Reports saved with the date, backend, model and prompt version; `docs/decisions.md` records what changed the numbers.
8. Laravel: `apps/api-laravel` with its Dockerfile and compose service; `/api/health`, `/api/search` and `/api/ask` exactly as in the contract, over the shared tables (Eloquent models `Document` and `Chunk`, read only), streaming with `response()->stream`, the same prompt version, threshold and providers (at least Gemini and Ollama) as api-node; Pint and PHPStan (Larastan) in CI; PHPUnit tests with `Http::fake()`; a contract test that calls both backends with the same request; evals on both backends (after my OK), compared in `docs/decisions.md`; compose profiles `node` and `laravel`.
9. Design: shared components (Button, Input, Card, AnswerPanel, SourceList), Tailwind theme tokens, favicon, all UX rules from `.claude/rules/ux.md`. The look is chosen with my design-picker skill before any code: live numbered variants on light and dark, in rounds, until every part is picked. The skill is copied into this project as a personal skill at the start of this stage (manual step 8), not installed as a plugin: a copy never updates by itself and works only here. When the skill conflicts with `ux.md`, `web.md` or the project rules, the rules win. Record the use of the skill in `docs/decisions.md`. Keyboard, screen reader, phone width and Lighthouse checks, with the numbers in the PR.
10. Production: structured logs with a request id in both backends, cache for repeated questions, rate limit on `/api/ask`, graceful shutdown, multi-stage Dockerfiles for all three apps (non-root user, small final image), a production compose file with Nginx in front (reverse proxy: `/api` to the backend, the rest to the static web build), Flyway run as a one-off step before the apps start.
11. Deploy: propose the deploy options from section 6 of `START-HERE.md` and wait for my pick. In every option: GitHub Actions builds the images and pushes them to GitHub Container Registry on merge to `main`; secrets only in GitHub Secrets and the server's `.env`; a runbook in `README.md` (first setup, deploy, migrations, logs, rollback, database backup). After the first deploy, repeat Lighthouse on the real server (decision 143).

Optional: stages 8 (Laravel) and 9 (Design) do not depend on each other; if I ask, they can run in parallel in two git worktrees as an exercise in agent orchestration. By default they go one after the other.

Later, optional: hybrid search (Postgres full-text + vectors), reranking, a second source (VMI/Sodra pages), conversation history.
