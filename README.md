# Handbook Search

> Work in progress: the project is built in stages; this README follows what already works.

Ask questions about a company handbook and get answers grounded in its pages, with links to the sources.
The data is the public [GitLab Handbook](https://gitlab.com/gitlab-com/content-sites/handbook) (markdown).

## Why

A portfolio project that solves one task on two backend stacks:

- the same HTTP API is built twice, in **Node.js (TypeScript, Fastify)** and in **PHP (Laravel)**, behind one OpenAPI contract;
- both backends read one **PostgreSQL + pgvector** database whose schema is owned by **Flyway** migrations;
- one **React** app works with either backend;
- answer quality is measured with **evals** (retrieval hit rate, answer correctness, refusals, cost and latency), so the two backends and the LLM providers can be compared on the same questions.

## How it works (planned)

1. **Ingest** (Node): read the handbook markdown with streams, split pages into chunks, store them with a content hash so a re-run skips unchanged pages.
2. **Embeddings**: turn each chunk into a vector and store it in pgvector with an HNSW index.
3. **Ask**: embed the question, retrieve the closest chunks, send them as context to an LLM and stream the answer back with Server-Sent Events, ending with the source pages. Below a relevance threshold the answer says the handbook does not cover the question.

LLMs and embedders are behind provider interfaces chosen by config: **Ollama** (local, free), **Gemini** (free tier) and **Claude** (paid, optional).

## Planned stack

| # | Part | Tools |
| --- | --- | --- |
| 1 | Database | PostgreSQL, pgvector, Flyway |
| 2 | Node API | Node.js LTS, TypeScript (strict, ESM), Fastify, zod, Drizzle |
| 3 | PHP API | PHP, Laravel, Eloquent (read only) |
| 4 | Web | React, Vite, TanStack Query, Tailwind CSS |
| 5 | Quality | Vitest, PHPUnit, ESLint, Prettier, Pint, PHPStan, Playwright |
| 6 | DevOps | pnpm workspaces, Docker Compose, GitHub Actions, Nginx |

## Layout (planned)

```
db/migrations/      Flyway SQL migrations
apps/api-node/      Node.js API, ingest and embeddings
apps/api-laravel/   Laravel API (same contract)
apps/web/           React app
contract/           openapi.yaml
evals/              question set and reports
docs/decisions.md   decisions and why
```

## Running it

Nothing runs yet. When stage 2 lands, the database will start with Docker Compose and the Node app with pnpm:

```bash
docker compose up -d db
docker compose run --rm flyway migrate
pnpm install --frozen-lockfile
pnpm check
```

Later: `docker compose --profile node up` or `docker compose --profile laravel up` starts the whole app with one backend.

## Decisions

See [docs/decisions.md](docs/decisions.md).
