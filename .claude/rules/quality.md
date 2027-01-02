# Checks and tests (all projects)

## Checks
- The project's check commands are listed in `CLAUDE.md` (types and tests, lint, format). All pass before a PR is opened; the CI runs the same steps.
- Types are strict: no unused variables or parameters.
- ESLint enforces what it can of `code-style.md`; the mapping is in `eslint.md`. A rule ESLint enforces stays in the rules as one line so the reason is not lost; the rest is kept by the reviewer. When a review keeps finding the same mistake that an ESLint rule could catch, propose the rule.
- Dependency audit in the CI on every PR: `pnpm audit --audit-level=high` (npm: `npm audit --audit-level=high`; PHP: `composer audit`). A high or critical issue fails the build; the fix is a dependency update, never `--force` or an ignore without my OK and a line in `docs/decisions.md` (why, until when).
- Prettier formats (`.prettierrc.json`: single quotes, width 120, no trailing commas); formatting rules are off in ESLint (`eslint-config-prettier`). Format before a commit (the IDE can do it on save).
- The Node version is written once: `engines` in `package.json`; the CI reads it. With `engine-strict=true` in `.npmrc` the install fails on another Node.
- The package manager version is pinned in `packageManager` in the root `package.json` (for example `pnpm@12.30.1`); the CI reads it. The lockfile is committed; the CI installs with `pnpm install --frozen-lockfile` (with npm: `npm ci`), which fails when the lockfile does not match `package.json`.

## CI (GitHub Actions)
- Every action in `uses:` is pinned to a full commit SHA, with the version in a comment on the same line: `uses: <owner>/<action>@<40-character SHA> # v1.2.3`. A tag can be moved to other code, a SHA cannot. Take the SHA from GitHub, never from memory: `gh api repos/<owner>/<action>/commits/<tag> --jq .sha`.
- Every workflow sets `permissions: contents: read` at the top level. A job that needs more (for example `packages: write` to push an image) gets it in that job only.
- No secrets in the CI that the tests do not need. Tests use fakes (see Tests), so the usual number is zero; deploy secrets are used only in the deploy job.
- `.github/dependabot.yml` updates the pinned actions weekly (`github-actions`), both the SHA and the version comment. Its PRs follow `workflow.md` like any Dependabot PR.
- `cooldown: default-days: 7` in that file: a new release waits 7 days before Dependabot proposes it, so a hacked release is likely to be found first (the same idea as `minimumReleaseAge` in pnpm).

## Tests
- Vitest for TypeScript; a test lies next to the file it tests (`<name>.test.ts`, `.test.tsx` for a component); import `describe`, `it`, `expect` from `vitest` (no globals). PHPUnit for PHP.
- A test name tells the behaviour in English. Test data is made by a named arrow function at the top of the file (`createFile`), not copied in each test.
- No network, no real config, no real keys and no real data of mine in tests: outside services are fakes; files go to a temporary folder (`fs.mkdtempSync`) removed in `afterEach`. The only socket a test may open is a local server on `127.0.0.1` with a random port (`listen(0)`). A test that waits for a timer uses short times given to the code.
- What to test: logic with branches, edge values, and mistakes that cost much (data, safety, state, a timer). Do not test code where the code is the answer. A new function of that kind, or a changed behaviour, comes with a test in the same PR.
- A flaky test is not re-run until it passes: find the cause first, show it, then fix the test.
- A test of logic is checked once by breaking the code on purpose and seeing it fail. Do not weaken a test to make it pass.
