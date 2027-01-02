---
paths:
  - "apps/**/*.test.ts"
  - "apps/**/*.test.tsx"
  - "evals/**/*.test.ts"
  - "apps/api-laravel/tests/**/*.php"
  - "apps/api-laravel/phpunit.xml"
  - "**/vitest.config.*"
---

# Test rules (details; the general rules are in `quality.md`)

## PHP / Laravel
- Feature tests for endpoints in `tests/Feature/`, unit tests for services in `tests/Unit/`. Never run against the dev database (set the test database or SQLite in memory in `phpunit.xml` first).
- `RefreshDatabase` when Laravel owns the schema; data from factories, not copied arrays.
- Freeze time with `$this->travelTo()` for anything about time windows; test the edges (just inside and just outside).
- No Redis or network in tests: bind in-memory implementations of the interfaces, `Http::fake()`, the `array` cache driver, `Queue::fake()` / `Bus::fake()`, or run a job synchronously when the test is about its effect.

## TypeScript / web
- Two Vitest projects in a web app: `unit` (Node: pure functions) and `ui` (jsdom: `ui/hooks`, `ui/context`, `ui/components`); the `test` script runs both. The folder decides the environment; in `ui/components` the extension does: `.test.tsx` runs in `ui`, `.test.ts` (the `utils.ts` of a component) in `unit`.
- External clients are fakes; a stream is tested with a fake `fetch` that returns a `ReadableStream` of SSE events; cancellation by aborting mid-stream.

## Both
- Cover the risky cases first (data loss, repeated runs, time windows, limits, cache expiry, aborted requests); the project's list of risky cases is in `CLAUDE.md`.
- When an API is built twice to one contract, a contract test sends the same requests to both and compares the responses.
