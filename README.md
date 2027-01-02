# Handbook Search

Ask questions about a company handbook and get answers grounded in its pages, with links to the sources.

https://github.com/user-attachments/assets/e0cc1596-8d61-4290-88d9-c78b16e611ec

Answers are generated from the GitLab Handbook (© GitLab); sources are linked in every answer.

The data is the public [GitLab Handbook](https://gitlab.com/gitlab-com/content-sites/handbook) (markdown).

## Why

A portfolio project that solves one task on two backend stacks:

- the same HTTP API is built twice, in **Node.js (TypeScript, Fastify)** and in **PHP (Laravel)**, behind one OpenAPI contract;
- both backends read one **PostgreSQL + pgvector** database whose schema is owned by **Flyway** migrations;
- one **React** app works with either backend;
- answer quality is measured with **evals** (retrieval hit rate, answer correctness, refusals, cost and latency), so the two backends and the LLM providers can be compared on the same questions.

## How it works

1. **Ingest** (Node): read the handbook markdown with streams, split pages into chunks, store them with a content hash so a re-run skips unchanged pages.
2. **Embeddings**: turn each chunk into a vector and store it in pgvector with an HNSW index.
3. **Ask**: embed the question, retrieve the closest chunks, send them as context to an LLM and stream the answer back with Server-Sent Events, ending with the source pages. Below a relevance threshold the answer says the handbook does not cover the question.

LLMs and embedders are behind provider interfaces chosen by config: **Gemini** (the default, paid Tier 1), **Ollama** (local, free) and **Claude** (paid, optional, answers only).

## Stack

| #   | Part     | Tools                                                        |
| --- | -------- | ------------------------------------------------------------ |
| 1   | Database | PostgreSQL, pgvector, Flyway                                 |
| 2   | Node API | Node.js LTS, TypeScript (strict, ESM), Fastify, zod, Drizzle |
| 3   | PHP API  | PHP, Laravel, Eloquent (read only)                           |
| 4   | Web      | React, Vite, TanStack Query, Tailwind CSS                    |
| 5   | Quality  | Vitest, PHPUnit, ESLint, Prettier, Pint, PHPStan, Playwright |
| 6   | DevOps   | pnpm workspaces, Docker Compose, GitHub Actions, Nginx       |

## Layout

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

Requirements: Docker, Node.js 26 LTS (see `engines` in `package.json`) and pnpm 12.30.1 (`corepack enable` picks the version from `packageManager`).

```bash
cp .env.example .env                       # then set your own POSTGRES_PASSWORD and DATABASE_URL
docker compose up -d db                    # PostgreSQL 18 + pgvector on 127.0.0.1:5432
docker compose run --rm flyway migrate     # apply db/migrations
docker compose run --rm flyway info        # list applied migrations
pnpm install --frozen-lockfile
pnpm --filter ./apps/api-node dev          # API on http://127.0.0.1:3000 (run it in its own terminal)
curl http://127.0.0.1:3000/api/health      # {"status":"ok","database":"up"}
```

Both backends answer only to the names in `ALLOWED_HOSTNAMES` (`localhost` and `127.0.0.1` by default): a request with another `Host` gets a 400, so a website cannot reach the local API through a name of its own (DNS rebinding, decision 92). A body must have the `Content-Type` `application/json`; any other type gets a 415 (decision 94).

Every answer has the header `X-Request-Id`, and the same id is the `requestId` of its lines in the logs, which are JSON in both backends and in Nginx (decision 125). To see everything about one request to Laravel, take the id from `curl -i` and run `docker compose --profile laravel logs | grep <id>`; the log of api-node is in its terminal.

When a backend is asked to stop, it takes no new requests and gives the open answers up to 25 seconds to finish (decision 127).

In `dev` mode Ctrl+C is caught by `tsx watch`, so the app's graceful shutdown (log line `shutting down`) shows only with `pnpm --filter ./apps/api-node start`.

The web app runs next to the API, in a terminal of its own:

```bash
pnpm --filter ./apps/web dev               # the page on http://localhost:5173; it passes /api to the API on port 3000
```

Ask a question to see the answer as it is written, then its sources. Stop or closing the page cancels the request, so the model stops too; Enter sends nothing until the answer is stopped or done. The colours follow the light or dark setting of the system. Do not add `--host`: the dev server is for this machine only.

#### The page without paid calls

The same page over fake providers: prepared vectors and answers, no key is read, nothing leaves this machine. It needs the [test database](#test-database) and two terminals; Ctrl+C in the first one empties that database again.

```bash
pnpm --filter ./apps/api-node dev:fake     # the API on port 3100; its log says "providers: embeddings=fake, answers=fake"
pnpm --filter ./apps/web dev:fake          # the page on http://localhost:5173, connected to port 3100
```

A question for each state:

| #   | State                       | Question                                        |
| --- | --------------------------- | ----------------------------------------------- |
| 1   | searching, for 3 seconds    | `Who is on call? Answer slowly`                 |
| 2   | writing for 30 s, Stop      | `How do I send an expense report?`              |
| 3   | done, with a source         | `Who is on call at the weekend?`                |
| 4   | not covered                 | `How do I bake bread?`                          |
| 5   | an error, then Retry works  | `Why does the on call page fail?`               |
| 6   | the server is not reachable | any question after Ctrl+C in the first terminal |

Do not run it at the same time as `pnpm test`, PHPUnit or the end-to-end tests: all of them use `handbook_test`.

#### Checks

The CI runs the same (plus `pnpm audit --audit-level=high`, a schema drift check and the end-to-end tests):

```bash
pnpm check         # types and tests (pnpm typecheck and pnpm test; one file: pnpm test <path>)
pnpm lint          # ESLint
pnpm format:check  # Prettier (pnpm format to fix)
```

### The Laravel backend

The same API in PHP: `/api/health`, `/api/search` and `/api/ask`. It runs in Docker (no PHP on the host): Nginx takes the HTTP requests and passes them to PHP-FPM, which keeps several PHP processes ready. The code is mounted, so a change needs no new build.

```bash
docker compose build api-laravel                                # once, and after a change of its Dockerfile or docker/
docker compose run --rm --no-deps api-laravel composer install  # packages from composer.lock
docker compose --profile laravel up                             # http://127.0.0.1:8000 (run it in its own terminal)
curl http://127.0.0.1:8000/api/health                           # {"status":"ok","database":"up"}
```

It takes the database from `POSTGRES_*` in `.env` and can only read it: PostgreSQL refuses its writes (`PGOPTIONS` in `docker-compose.yml`). If your user id is not 1000 (`id -u`), set `APP_UID` and `APP_GID` in `.env`. The web app talks to it with `PROXY_API_URL=http://127.0.0.1:8000 pnpm --filter ./apps/web dev`.

The embedding provider comes from the same settings in `.env` as for api-node (`EMBEDDING_PROVIDER`, `EMBEDDING_TEXT_FORMAT`, `GEMINI_API_KEY`), so both search the same vectors; only the address of Ollama is set in `docker-compose.yml`. A missing key or a wrong value stops the container with its name in the log. After a change of `.env` run `docker compose --profile laravel up` again: it makes a new container.

The answers use the settings of api-node too (`LLM_PROVIDER`, `RELEVANCE_THRESHOLD`, `ANSWER_PART_LIMIT`, `EXPOSE_USAGE`), but only with `gemini` or `ollama`: with `LLM_PROVIDER=claude` the container stops at once. One real question to the running backend (about 0.0005 USD with Gemini); `-N` shows the pieces as they come:

```bash
curl -N http://127.0.0.1:8000/api/ask -H 'Content-Type: application/json' -d '{"question":"Who is on call at the weekend?"}'
```

A PHP process keeps its connections to Gemini or Ollama open for the next calls, which saves 0.2 to 0.4 s an answer (decision 140). `SHARE_PROVIDER_CONNECTIONS=false` in `.env` and a new container (`up -d` again) bring a new connection for every call back, without a change of the code.

One real search without a server, the twin of `smoke:search` in api-node (one paid call of a few tokens):

```bash
docker compose run --rm api-laravel php artisan smoke:search "Who is on call at the weekend?"
```

Checks (the CI runs the same, plus `composer audit`); the tests need the [test database](#test-database):

```bash
docker compose run --rm api-laravel vendor/bin/phpunit
docker compose run --rm --no-deps api-laravel vendor/bin/phpstan analyse --memory-limit=1G
docker compose run --rm --no-deps api-laravel vendor/bin/pint --test   # without --test it fixes the style
node --test apps/api-laravel/docker/check-nginx.js                     # Nginx itself; needs the running backend
```

`check-ask.js` checks the stream of `/api/ask` through the real Nginx and PHP-FPM: the pieces come at once, the work stops when the client leaves, and an open answer is finished when PHP is asked to stop (it stops the PHP container and starts it again). It needs fake providers and the test database, so it costs nothing. The first command switches the running backend to them, the last one switches it back to `.env`:

```bash
POSTGRES_DB=handbook_test EMBEDDING_PROVIDER=fake LLM_PROVIDER=fake LOG_LEVEL=info docker compose --profile laravel up -d --wait --no-deps --force-recreate api-laravel api-laravel-nginx
node --test apps/api-laravel/docker/check-ask.js
docker compose --profile laravel up -d --wait --no-deps --force-recreate api-laravel api-laravel-nginx
```

When only the PHP container is recreated, Nginx may answer 502 or 504 for up to about 10 s, until it asks Docker for the new address; after a failed lookup it asks again in 5 s (`resolver_timeout`, decision 131). After a change of `docker/nginx.conf` recreate its container: `docker compose --profile laravel up -d --force-recreate --no-deps api-laravel-nginx`.

### Production layout

[compose.production.yml](compose.production.yml) runs finished images instead of mounted code, with one of the two backends:

```
browser ──▶ web (Nginx: TLS, headers, rate limit, the page, /api) ──▶ api-node (HTTP) or api-laravel (PHP-FPM) ──▶ db (PostgreSQL)
            https://localhost:8443                                    as handbook_reader                           ▲
            http://localhost:8080 only redirects there                flyway: runs once before the backend, ends ──┘ as the owner
```

Only Nginx has a port outside. It ends HTTPS, adds the security headers (CSP, COOP, HSTS and others, decision 138) and limits the requests (decision 139), once for both backends. At a larger scale a load balancer or an API gateway would take the place of this Nginx in front of several copies of a backend, and in Kubernetes an ingress.

| #   | Image                         | Base                | User       | What is in it                                      |
| --- | ----------------------------- | ------------------- | ---------- | -------------------------------------------------- |
| 1   | `handbook-search-web`         | `nginx` (alpine)    | `nginx`    | the built page and the settings of Nginx           |
| 2   | `handbook-search-api-node`    | `node` (alpine)     | `node`     | one built JavaScript file and the runtime packages |
| 3   | `handbook-search-api-laravel` | `php` (fpm, alpine) | `www-data` | the code and the packages without the test tools   |
| 4   | `handbook-search-flyway`      | `flyway` (alpine)   | a user id  | the migrations                                     |

After every merge into `main` the CI builds the four images, checks exactly these and pushes them to GitHub Container Registry as `ghcr.io/filchev-igor/<image>:<SHA of the commit>`. There is no `latest`, so a deploy always names a version (decision 145). `IMAGE_TAG=<SHA>` before the commands below takes those images; without it the tag is `local`, the images that `build` makes on this machine.

Every image, here and in `docker-compose.yml`, is pinned by its tag and its digest, and every action of the CI by its commit. Dependabot proposes new ones once a week, 7 days after their release at the earliest (decision 134).

The project has a name and a volume of its own, so its database is not the one of development and starts empty. It takes the same `.env`; set `HANDBOOK_READER_PASSWORD` there (`openssl rand -hex 32`). It also needs a [certificate](#https-on-this-machine). The first start, with the data from the newest [backup](#restore):

```bash
docker compose -f compose.production.yml --profile node build                      # or --profile laravel, here and below
docker compose -f compose.production.yml up -d --wait db
COMPOSE_FILE=compose.production.yml pnpm restore:backup --database handbook        # before the first start of a backend
docker compose -f compose.production.yml --profile node up -d                      # https://localhost:8443
docker compose -f compose.production.yml --profile node logs --tail 50
docker compose -f compose.production.yml --profile node down                       # the data stays in the volume
```

To change the backend, run `down` with the old profile, then `up` with the other: both use the same port. The logs of each container are limited to 3 files of 10 MB.

The smoke test starts the built images as a project of its own, with fake providers and a database in memory, and removes them. It costs nothing, and both backends may run at the same time:

```bash
BACKEND=node node --test docker/check-production.js
BACKEND=laravel node --test docker/check-production.js
```

It makes its own certificate with `openssl`, so it needs no mkcert.

#### What is in the images

Only code and packages. The texts of the handbook come from the database alone, and the settings from `.env` when a container starts. A public image cannot be taken back, so the CI checks this before it pushes:

```bash
node --test docker/check-image-contents.js   # all four; BACKEND=node or BACKEND=laravel for the images of one backend
```

It unpacks every layer, also what a later layer deletes, and fails on a file of ours that is not in the list of allowed ones, a `.env` or a dump, a private key or an API key, a password in the environment or the build history, or an expected answer of the evals. On a machine with the data it can look for the handbook itself as well, with pieces of the real pages from the database:

```bash
docker compose exec -T db sh -c 'psql -At -U "$POSTGRES_USER" -d "$POSTGRES_DB" -c "SELECT DISTINCT piece[1] FROM chunks, LATERAL (SELECT regexp_matches(content, \$\$[A-Za-z0-9 ,]{50,}\$\$, \$\$g\$\$) AS piece LIMIT 3) AS pieces"' > /tmp/handbook-texts.txt
HANDBOOK_TEXTS_FILE=/tmp/handbook-texts.txt node --test docker/check-image-contents.js
```

#### HTTPS on this machine

[mkcert](https://github.com/FiloSottile/mkcert) makes a certificate authority (CA) that only this computer trusts, and certificates signed by it. Run in WSL, in the folder of the project:

```bash
mkcert -install                                   # makes the CA; WSL trusts it
mkdir -m 700 certs                                # closed to other users; git and Docker builds ignore it
mkcert -cert-file certs/certificate.pem -key-file certs/key.pem localhost 127.0.0.1
chmod 600 certs/key.pem                           # only its owner can read the key
sudo chown 101 certs/key.pem                      # the owner is the user of Nginx in the container
```

On a server it is the same: mode 600 and the owner 101, never a key that everyone can read. Compose ignores `uid`, `gid` and `mode` of a secret that is a file, so the owner is set on the file itself. A new certificate needs both commands again; delete the old `certs/key.pem` first, because mkcert cannot write into a file of another user.

A browser in Windows does not look at the CAs of WSL. Give Windows the certificate of the CA, `rootCA.pem`, and never its key:

1. In WSL: `cp ~/.local/share/mkcert/rootCA.pem /mnt/c/Users/Public/mkcert-wsl-ca.crt` (the folder is the one `mkcert -CAROOT` prints).
2. In PowerShell, as yourself and not as an administrator: `Import-Certificate -FilePath C:\Users\Public\mkcert-wsl-ca.crt -CertStoreLocation Cert:\CurrentUser\Root`. Windows shows the name of the CA (it starts with `mkcert`) and asks for a confirmation.
3. Delete the copy in `C:\Users\Public` and start the browser again. Firefox has a list of CAs of its own.

To take the trust back: `certmgr.msc`, Trusted Root Certification Authorities, delete the entry `mkcert ...`; in WSL `mkcert -uninstall`.

- `rootCA-key.pem` can sign a certificate for any website, and this computer would believe it. It stays in the folder of mkcert: never in the repository, a backup, a chat or on a server.
- Never use `mkcert -pkcs12`: up to version 1.4.4, the newest release, it writes the private key into a file that every user of the computer can read, with a known password (CVE-2026-158245).
- Another certificate, for example from Let's Encrypt on a server: `TLS_CERTIFICATE_FILE` and `TLS_KEY_FILE` in `.env`. After a change recreate the container of Nginx: `docker compose -f compose.production.yml --profile node up -d --force-recreate --no-deps web-node`.
- `HSTS_MAX_AGE` stays 0 here: HSTS is for a name with all its ports, so every `http://localhost:<port>` would stop working.

#### What limits the cost

| #   | Guard                               | Limit                                                                                                 | Where                                   |
| --- | ----------------------------------- | ----------------------------------------------------------------------------------------------------- | --------------------------------------- |
| 1   | Rate limit for one client           | 3 requests a minute, 4 at once                                                                        | `apps/web/docker/default.conf.template` |
| 2   | Rate limit for all clients together | 5 requests a minute, 6 at once: at most about 7,200 a day                                             | the same file                           |
| 3   | Spend cap of the project (monthly)  | an amount you choose; Google calls it experimental, and it may react about 10 minutes late            | Google AI Studio                        |
| 4   | Prepaid balance without auto-reload | the calls stop when it is empty, also with about 10 minutes of delay; all keys of the billing account | Google AI Studio, decision 35           |

Guards 1 and 2 count in the memory of Nginx, so a restart sets them to zero. They cannot count a day: the longest unit of Nginx is a minute.

To set the spend cap (3), open **Spend** in [Google AI Studio](https://aistudio.google.com/), then **Monthly spend cap → Edit spend cap**. Keep auto-reload off: the balance (4) is the last guard, and the most that can be lost is what is left on it. There is no limit of a day: AI Studio manages the quotas of the Gemini API, and the Google Cloud console shows none for the project of our key (decision 139). Source: [billing of the Gemini API](https://ai.google.dev/gemini-api/docs/billing), read on 2027-01-02.

### Runbook

How one version of the app is put on a machine and looked after there. The script is checked on a local machine and in the CI, with trial versions; what only a real server has is listed at the end and is **not tried yet**. All commands run in the folder with `compose.production.yml`. `<SHA>` is the full SHA of a commit on `main` whose CI run is green; `node` can be `laravel` everywhere.

#### First setup

The machine needs Docker with compose, and no copy of the repository, no Node and no `gh`.

1. Make a folder and copy `compose.production.yml` and `docker/deploy.sh` into it, both from the commit that is deployed.
2. Copy `.env.example` there as `.env`, fill it in and close it: `chmod 600 .env`. Required: `POSTGRES_*`, `HANDBOOK_READER_PASSWORD` (`openssl rand -hex 32`), `GEMINI_API_KEY`.
3. Put the certificate and its key into `certs/` (mode 600 and the owner 101 for the key, see [HTTPS on this machine](#https-on-this-machine)).
4. Load the data. Take `handbook.dump` from the newest [backup](#backups) and restore it into the still empty database, before the first deploy:

```bash
docker compose -f compose.production.yml up -d --wait db
docker compose -f compose.production.yml exec -T db sh -c 'pg_restore -U "$POSTGRES_USER" -d "$POSTGRES_DB" --single-transaction --no-privileges' < handbook.dump
```

#### Deploy and rollback

```bash
BACKEND=node ./deploy.sh <SHA>      # in a copy of the repository: docker/deploy.sh
cat deploy-state/version            # what is running now
```

| #   | Step                                       | When it fails                                       |
| --- | ------------------------------------------ | --------------------------------------------------- |
| 1   | Downloads the images                       | nothing was changed                                 |
| 2   | Saves the database to `deploy-state/`      | the old version goes on                             |
| 3   | Runs the migrations, starts the new images | the version before it is started again, exit code 1 |
| 4   | Asks `/api/health` through Nginx           | the same                                            |

There is one copy of each service, so the site is away for some seconds.

A rollback is the same command with an older SHA; when `compose.production.yml` changed in between, take it from that commit too. A rollback does **not** take migrations back: the older code runs on the newer schema. So a migration must fit the version before it as well: first add the new column, and drop the old one only in a later version.

To change the backend, stop the old one, then deploy the other:

```bash
docker compose -f compose.production.yml --profile node down      # the data stays in the volume; never add -v
rm deploy-state/version
BACKEND=laravel ./deploy.sh <SHA>
```

#### Logs, migrations, disk

```bash
docker compose -f compose.production.yml --profile node ps
docker compose -f compose.production.yml --profile node logs --tail 100 api-node web-node
docker compose -f compose.production.yml --profile node logs api-node web-node | grep <X-Request-Id>   # one request
docker compose -f compose.production.yml logs flyway                                                  # the last migrations
docker image ls 'ghcr.io/filchev-igor/*'                                                              # old versions stay; remove them with docker image rm
```

#### Backup and restore on the machine

`deploy.sh` keeps the newest 5 dumps in `deploy-state/dumps/`, each from before a deploy. They are on the same disk, so they help against a bad migration and not against the loss of the machine; for that there are the [backups](#backups) of the computer where the data is made. The only thing that the site itself writes is the cache of answers.

To go back to a dump, restore it into a second database, so nothing is deleted before the new one works:

```bash
docker compose -f compose.production.yml exec -T db sh -c 'createdb -U "$POSTGRES_USER" restored && pg_restore -U "$POSTGRES_USER" -d restored --single-transaction --no-privileges' < deploy-state/dumps/<file>
```

Then set `POSTGRES_DB=restored` in `.env` and deploy the version that fits it (this last step is not tried yet).

#### When there is a real server

Open, in this order (decisions 146 and 148); none of it is tried:

1. Ubuntu with its own user, login only by SSH key, `ufw` with the ports 22, 80 and 443.
2. Basic auth in Nginx for the whole site but the health check, **before** the port is opened: the handbook must not be public.
3. The address of the ports: `compose.production.yml` publishes them on `127.0.0.1` only. Docker opens its ports past `ufw`.
4. A certificate from Let's Encrypt with a renewal that recreates the container of Nginx; the name of the site in `ALLOWED_HOSTNAMES`; `HSTS_MAX_AGE=300` first.
5. A job in the CI that runs `deploy.sh` over SSH with a key of its own.
6. Lighthouse on the real address.

The check of the script, with three trial versions of the built images (one with a new migration, one that does not start), fake providers and a database in memory:

```bash
BACKEND=node node --test docker/check-deploy.js      # and BACKEND=laravel; both may run at the same time
```

### Contract test

The same requests go to both backends, and both answers must be the one [the contract](contract/openapi.yaml) asks for: search, streamed answers, long texts with emoji, and everything that must be refused. It starts api-node itself and needs Laravel with fake providers and the test database, as `check-ask.js` above: run it between the same two commands. It costs nothing.

```bash
pnpm test:contract   # another address of Laravel: LARAVEL_API_URL=http://127.0.0.1:<port> before the command
```

Do not run it at the same time as `pnpm test`, PHPUnit or the end-to-end tests: all of them use `handbook_test`.

### Loading the handbook

Clone the handbook next to this project (not into it), then load one section:

```bash
git clone --depth 1 https://gitlab.com/gitlab-com/content-sites/handbook.git ../gitlab-handbook
pnpm --filter ./apps/api-node ingest ../gitlab-handbook/content/handbook/support
```

The command can be repeated and stopped at any time: unchanged pages are skipped (content hash), a changed page replaces its chunks in one transaction, a page whose file is gone is deleted, but only inside the loaded folder. Broken pages are listed and the exit code is 1; an include nested deeper than one level is skipped with a warning.

The handbook belongs to GitLab B.V. and has a licence of its own, see [Licence](#licence). Its pages are neither in this repository nor in the images, and every stored page keeps the link to its source. There is no public demo (decision 146).

### Embedding provider

`EMBEDDING_PROVIDER` in `.env` chooses who turns texts into vectors (768 numbers in both cases):

1. `gemini` (default): `gemini-embedding-2` on the paid Tier 1, about 0.12 USD for the 3,030 chunks of one section; set `GEMINI_API_KEY`. The free tier works too, but it allows 1,000 texts a day, its limits are lower than the pace in `gemini-embeddings.ts`, and Google may use the texts to improve its products.
2. `ollama`: `embeddinggemma:300m` on this machine, free and offline. The service is off by default:

```bash
docker compose --profile ollama up -d ollama
docker compose --profile ollama exec ollama ollama pull embeddinggemma:300m   # about 620 MB, once
```

Then make the missing vectors:

```bash
pnpm --filter ./apps/api-node embed                    # only the estimate: chunks, calls, tokens, time, price
pnpm --filter ./apps/api-node embed --limit 10 --yes   # a trial run
pnpm --filter ./apps/api-node embed --yes              # everything that is left
```

The run keeps to the limits of Tier 1 by itself. It can be stopped at any time: every batch is saved at once, and the next run goes on from there. Run it again after each `ingest`: changed pages get new chunks without vectors.

Vectors of different providers or text formats (`EMBEDDING_TEXT_FORMAT`) are not comparable: after a change every chunk needs a new vector.

### Searching

With the vectors in place and the API running, ask for the parts of the handbook closest in meaning to a query:

```bash
curl -s http://127.0.0.1:3000/api/search -H 'Content-Type: application/json' -d '{"query":"Who is on call at the weekend?","limit":3}'
```

Or without a running server: the same app inside one command, which prints the titles, headings and scores of the top 5:

```bash
pnpm --filter ./apps/api-node smoke:search "Who is on call at the weekend?"
```

Each query is one paid call to the embedding provider (a few tokens). The API needs the keys of the chosen providers (embeddings and answers) to start.

### Asking

`POST /api/ask` answers a question from the handbook and streams the text as Server-Sent Events (`-N` shows it as it comes):

```bash
curl -N http://127.0.0.1:3000/api/ask -H 'Content-Type: application/json' -d '{"question":"Who is on call at the weekend?"}'
```

The stream is a number of `token` events and one last event: `done` with the source pages (or `"isCovered":false` when the handbook does not cover the question), or `error`. A question is "not covered" when no part reaches `RELEVANCE_THRESHOLD`, or when the model finds no answer in the parts it got.

Or without a running server, one or several questions at once; every question is one call to the embedding provider and at most one to the model:

```bash
pnpm --filter ./apps/api-node smoke:ask "Who is on call at the weekend?" "How do I bake bread?"
```

`LLM_PROVIDER` in `.env` chooses who writes the answer:

| #   | Provider           | Model                   | Price of an answer (estimate)            | Needs                |
| --- | ------------------ | ----------------------- | ---------------------------------------- | -------------------- |
| 1   | `gemini` (default) | `gemini-3.5-flash-lite` | about 0.0005 USD (measured by the evals) | `GEMINI_API_KEY`     |
| 2   | `claude`           | `claude-haiku-5-5`      | about 0.0005 USD                         | `ANTHROPIC_API_KEY`  |
| 3   | `ollama`           | `qwen3.5:4b`            | free, slow on a CPU                      | the `ollama` service |

The Ollama client is tested only against a local test server so far (decision 43). Each answer logs its provider, model, prompt version, tokens, price and time, but never the question or the text.

A finished answer is kept for 24 hours in the table `answer_cache`, and the same question gets it again from either backend without a paid call (`"isCached":true` in the line "answer done" of the log). `ingest` and `embed` empty the table when they change something. `ANSWER_CACHE_TTL_SECONDS` in `.env` sets the time, `0` turns the cache off; it is always off in the evals, in `smoke:ask` and with fake providers. The key and the stored format are in [contract/openapi.yaml](contract/openapi.yaml) (`x-answer-cache`), the reasons in decision 128. To empty it by hand:

```bash
docker compose exec db sh -c 'psql -U "$POSTGRES_USER" -d "$POSTGRES_DB" -c "DELETE FROM answer_cache"'
```

### Evals

The question set is [evals/questions.json](evals/questions.json): 56 questions the section `handbook/support` answers, each with its expected pages and the key facts of a right answer, and 9 it does not answer. 40 of the 56 are easy (written from the text of the page) and 16 hard (in other words, with the answer on two pages, or written without opening the handbook).

The search evals check whether an expected page is among the first 1, 3, 5 and 10 chunks, and write a report to [evals/reports/](evals/reports/). When the answer is on two pages, both must be found. One run is 65 calls to the embedding provider (less than 0.001 USD).

```bash
pnpm evals --backend node --only search         # only the number of calls
pnpm evals --backend node --only search --yes   # the run and the report
```

The answer evals ask every question through `/api/ask`, then a stronger model, the judge (`gemini-3.8-flash`), marks each key fact as stated or missing, names contradictions and lists the claims that are not in the parts the model saw. The code counts the score. For each wrong answer the report says whether the expected page was among the parts: if not, the search failed, otherwise the model did.

```bash
pnpm evals --backend node --only answers --parts 5                                          # only the estimate
pnpm evals --backend node --only answers --parts 5 --questions ip-ban-duration,none-salary --yes   # a trial run, no report
pnpm evals --backend node --only answers --parts 5 --yes                                    # the run and the report
pnpm evals --backend node --only answers --parts 10 --yes
pnpm evals --backend node --only answers --parts 5 --run 2 --yes                            # an independent second run
pnpm evals --backend node --only compare --parts 5                                          # two prompts, two runs each, free
```

The same runs on the Laravel backend. It must be running with the settings of `.env` and with `EXPOSE_USAGE=true`, so that the evals see which model answered; `--database` and `--parts` do not work here, because the container has its own settings:

```bash
EXPOSE_USAGE=true docker compose --profile laravel up -d --wait --no-deps --force-recreate api-laravel api-laravel-nginx
pnpm evals --backend laravel --only search --yes
pnpm evals --backend laravel --only answers --yes   # without --yes only the estimate
docker compose --profile laravel up -d --wait --no-deps --force-recreate api-laravel api-laravel-nginx
```

Both backends gave the same search results for every question; Laravel answered 44 of 56 correctly, Node 45 and 46 in two runs, with the same prompt and parts, so the difference is chance (decision 108).

`LLM_PROVIDER` in `.env` chooses who writes the answers here too; the judge is always Gemini. `compare` reads the saved runs of the two prompts named in `COMPARED_PROMPTS` (`apps/api-node/src/scripts/evals-answers.ts`).

The first runs cost 0.11 USD with 5 parts and 0.16 USD with 10, by the counted tokens; the judge is the larger share, and its price doubles on 2027-01-01. With 5 parts 45 of 56 answers were correct, with 10 parts 47, so the app stays with 5 (decision 76). A new prompt, `answer-v3`, gave 94 correct answers in two runs together and `answer-v2` 91; the rule fixed before the runs asked for 4 more, so the app stays with `answer-v2` (decision 81).

Every answer and verdict is saved at once in `evals/runs/` (not in git: it holds the text of the handbook), so a stopped run goes on with the same command and pays nothing twice. `--run 2` starts an independent run, to see how much the answers change by chance. `ANSWER_PART_LIMIT` in `.env` sets the number of parts for the app itself, and `EXPOSE_USAGE=true` adds the model and its tokens to the last event of `/api/ask`; the evals turn it on themselves.

Another chunk size is tried in a database of its own, so the paid vectors of the main one stay:

```bash
docker compose exec db sh -c 'createdb -U "$POSTGRES_USER" handbook_chunks_800'
docker compose run --rm -e FLYWAY_URL=jdbc:postgresql://db:5432/handbook_chunks_800 flyway migrate
pnpm --filter ./apps/api-node ingest ../gitlab-handbook/content/handbook/support --database handbook_chunks_800 --chunk-size 800
pnpm --filter ./apps/api-node embed --database handbook_chunks_800          # the estimate; add --yes to pay
pnpm evals --backend node --only search --database handbook_chunks_800 --yes
```

For every database but the main one `ingest` needs `--chunk-size`, and for `handbook_chunks_<size>` it must be the size in the name: another size would replace all chunks and delete their paid vectors. Before `ingest` or `embed` in a database made before migration `V4`, run the `flyway migrate` command above with its name: both commands empty the table `answer_cache`, which it does not have yet.

For another text format, put `EMBEDDING_TEXT_FORMAT=content` before both `embed` and `evals`: the search uses only vectors made with the format of the config.

### Databases

All of them live in one PostgreSQL container (`docker compose up -d db`), in the Docker volume `db-data`:

| #   | Database                | What is in it                                                     | Can it be dropped        |
| --- | ----------------------- | ----------------------------------------------------------------- | ------------------------ |
| 1   | `handbook`              | the main one: chunks of 400 tokens, 3,030 paid vectors            | **no**                   |
| 2   | `handbook_chunks_200`   | stage 7 evals: chunks of 200 tokens                               | yes                      |
| 3   | `handbook_chunks_800`   | stage 7 evals: chunks of 800 tokens                               | yes                      |
| 4   | `handbook_content_only` | stage 7 evals: chunks of 400 tokens, vectors without the headings | yes                      |
| 5   | `handbook_test`         | the tests; empty between the runs                                 | yes, see "Test database" |

Databases 1 to 4 carry a comment that says the same; `\l+` shows it:

```bash
docker compose exec db sh -c 'psql -U "$POSTGRES_USER" -d postgres -c "\l+ handbook*"'
```

The experimental ones stay until the end of the project. To free the space, drop them; the command asks before each one. Making one again takes `ingest` and `embed` (about 0.13 USD):

```bash
docker compose exec db sh -c 'for name in handbook_chunks_200 handbook_chunks_800 handbook_content_only; do dropdb -U "$POSTGRES_USER" --interactive $name; done'
```

#### Backups

A backup is made by itself at the end of `ingest`, `embed --yes` and `pnpm evals` when they changed something, also when they stopped with an error after the first saved vector or answer. When the backup fails, the new data stays and the command ends with `BACKUP FAILED` and an error code. After Ctrl+C, or an `ingest` that stopped with an error, make one by hand:

```bash
pnpm backup
```

Each backup is a release of a **private** GitHub repository (`BACKUP_REPOSITORY`, through the login of `gh`) and a folder `~/backups/handbook-search/backup-<date>-<time in UTC>/`, together about 55 MB:

| #   | File                                       | What is in it                                                                               |
| --- | ------------------------------------------ | ------------------------------------------------------------------------------------------- |
| 1   | `<database>.dump`                          | every `handbook*` database but the test one, without the cached answers                     |
| 2   | `evals-runs.tar.gz`                        | `evals/runs/`: the paid answers and verdicts behind the reports                             |
| 3   | `handbook.tar.gz`, `handbook-version.json` | the pages and includes that the main database was made from, and the commit of the handbook |
| 4   | `SHA256SUMS`                               | the sums of the files; GitHub must have the same ones before the release is published       |

The newest 10 stay, in the repository and on the computer. Older ones are deleted only after the new one is published, and only releases and folders named `backup-<date>-<time>`. A failed backup leaves a folder `unfinished-...`, which is never counted and never deleted.

**`.env` is not in the backup:** it holds the keys and the passwords. Keep a copy of it in your password manager.

The pages are packed during `ingest` into the main database, because later the folder may already have newer ones. On a new computer, or for another set of pages, `pnpm backup --handbook <folder of ingest>` packs them by hand.

#### Restore

```bash
docker compose up -d --wait db
pnpm restore:backup --database handbook                            # the newest backup
pnpm restore:backup backup-2027-01-01-134251 --database handbook   # a certain one
```

It downloads the backup, checks the SHA-256 sums, restores the database in one transaction and runs `flyway migrate`, which adds newer migrations and the rights of `handbook_reader`. Only a missing or an empty database is restored: one with tables is refused and stays as it was, so after the loss of the volume restore before any `flyway migrate`. The eval runs and the pages stay in `~/backups/handbook-search/downloads/`; unpack them with `tar -xzf <file> -C <folder>`.

Without GitHub, the same from a folder on the computer, then `flyway migrate`:

```bash
name=handbook
docker compose exec -T db sh -c "createdb -U \"\$POSTGRES_USER\" $name; pg_restore -U \"\$POSTGRES_USER\" -d $name --single-transaction --no-privileges" < ~/backups/handbook-search/backup-2027-01-01-134251/$name.dump
```

| #   | Goal                            | Value                                                                                                         |
| --- | ------------------------------- | ------------------------------------------------------------------------------------------------------------- |
| 1   | RPO: how much data may be lost  | nothing after a finished `ingest`, `embed` or `evals`                                                         |
| 2   | RTO: how long the restore takes | **26 seconds**, measured on 2027-01-01: 6 to start PostgreSQL, 20 for the download, the check and the restore |

The time is for an installed project on the author's laptop and line, with the Docker images already there.

#### Restore drill

The same commands against a second, empty PostgreSQL that lives in memory. The real database is not touched:

```bash
export COMPOSE_PROJECT_NAME=handbook-drill COMPOSE_FILE=docker-compose.yml:docker-compose.drill.yml POSTGRES_PORT=55432
docker compose up -d --wait db
pnpm restore:backup --database handbook
docker compose down
unset COMPOSE_PROJECT_NAME COMPOSE_FILE POSTGRES_PORT
```

The drill of 2027-01-01 gave 312 documents, 3,030 chunks and 3,030 vectors, and the sums over all texts and vectors were the same as in the real database.

#### The role of the APIs

In production both APIs log in as `handbook_reader`: it reads `documents` and `chunks` and writes only `answer_cache` (decision 129). [afterMigrate\_\_reader_role.sql](db/migrations/afterMigrate__reader_role.sql) makes the role and its rights after every `flyway migrate`, with the password from `HANDBOOK_READER_PASSWORD`: only letters and digits, `openssl rand -hex 32` makes one. Without the variable the old password stays. In development the APIs still use the owner of the database, so nothing is to be set. A new table is closed to the role until it is named in that file.

```bash
node --test db/check-reader-password.js   # the password works, and neither Flyway nor PostgreSQL prints it
```

It uses `handbook_test` and leaves the role without a password, so never run it against a production server.

### Test database

Tests that write to PostgreSQL use a separate database, `handbook_test`, never the main one. Create it once, then set `TEST_DATABASE_URL` in `.env` (see `.env.example`):

```bash
docker compose exec db sh -c 'createdb -U "$POSTGRES_USER" handbook_test'
docker compose run --rm -e FLYWAY_URL=jdbc:postgresql://db:5432/handbook_test flyway migrate   # again after each new migration
```

Without `TEST_DATABASE_URL` these tests are skipped locally; in the CI they always run.

### End-to-end tests

Playwright opens the built page in Chromium against the real API and the test database above; the embedder and the model are fakes with prepared answers, so a run costs nothing. The browser is downloaded once:

```bash
pnpm --filter ./apps/web exec playwright install chromium   # on a fresh Linux add --with-deps (asks for sudo)
pnpm --filter ./apps/web test:e2e                           # starts and stops its own servers (ports 3100 and 5174)
```

Do not run them at the same time as `pnpm test`: both use `handbook_test`. After a run that was killed, start them once more: a normal end empties the database.

### Schema changes

Flyway owns the schema: add `db/migrations/V<n>__<description>.sql` (an applied file never changes), run `docker compose run --rm flyway migrate`, then regenerate the Drizzle schema with `pnpm --filter ./apps/api-node db:pull` and commit `apps/api-node/src/db/`. `db:pull` runs Prettier twice on purpose: the second pass still changes the generated file, the third does not, so one pass would fail the drift check in the CI.

The API contract is in [contract/openapi.yaml](contract/openapi.yaml).

## Decisions

See [docs/decisions.md](docs/decisions.md).

## Licence

1. **The code and the documentation of this project:** [MIT](LICENSE), © 2026 Igor Filchev. MIT does not cover the texts of the GitLab Handbook.
2. **The GitLab Handbook:** © GitLab B.V., [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/), as GitLab says in [Handbook Usage](https://handbook.gitlab.com/handbook/about/handbook-usage/#external-use-of-the-handbook) (read on 2027-01-02). Source: [handbook.gitlab.com](https://handbook.gitlab.com/). Whoever shares its text must name GitLab, link the source and the licence, and say what was changed; an adapted text stays under the same licence.
3. **Handbook text in this repository:** there are no whole pages. The expected facts in `evals/questions.json`, the answers in `evals/reports/` and the answers in the demo video hold short quotes from the handbook and text based on it. They were shortened and reworded, partly by a language model, and are shared under CC BY-SA 4.0 with the attribution of point 2. GitLab does not endorse this project.
4. **Images and backups:** the published images hold no text of the handbook (decisions 147 and 151). The backups hold whole pages and lie only in a private repository.
