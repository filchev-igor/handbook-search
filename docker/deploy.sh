#!/usr/bin/env bash
# Starts one version of the app from GitHub Container Registry. A rollback is the same command with an older version:
#   BACKEND=node ./deploy.sh <full SHA of a commit on main>        (or BACKEND=laravel)
# Run it in a folder with compose.production.yml, .env and the certificate; nothing else of the repository is needed.
# README.md, "Runbook".
set -euo pipefail

version="${1:-}"
backend="${BACKEND:-node}"
timeout_seconds="${DEPLOY_TIMEOUT_SECONDS:-120}"
state_folder="${DEPLOY_STATE_FOLDER:-deploy-state}"
version_file="$state_folder/version"
dump_folder="$state_folder/dumps"
kept_dumps=5

# compose reads it by itself, so every command below works with the same files.
export COMPOSE_FILE="${COMPOSE_FILE:-compose.production.yml}"

fail() {
  echo "deploy: $1" >&2
  exit 1
}

# run_compose <version> <arguments of docker compose>
run_compose() {
  IMAGE_TAG="$1" docker compose --profile "$backend" "${@:2}"
}

# The migrations run first, then the backend and Nginx. The exit code of --wait is not enough: when the time is over, compose
# 2.40.3 may give 0 although nothing is healthy (decision 149). So we ask ourselves, through Nginx, the backend and the database.
start_version() {
  run_compose "$1" up --detach --no-build --wait --wait-timeout "$timeout_seconds" &&
    run_compose "$1" exec -T "web-$backend" \
      curl --silent --fail --insecure --max-time 10 --output /dev/null https://127.0.0.1:8443/api/health
}

[[ "$version" =~ ^[0-9a-f]{40}$ ]] || fail 'give the full SHA of a commit: 40 characters, 0-9 and a-f'
[[ "$backend" == node || "$backend" == laravel ]] || fail 'BACKEND must be node or laravel'

# The dumps hold the whole database: only for the user who deploys.
umask 077
mkdir -p "$dump_folder"

exec 9> "$state_folder/lock"
flock --nonblock 9 || fail 'another deploy is running'

previous_version=''
previous_backend="$backend"

if [[ -f "$version_file" ]]; then
  read -r previous_version previous_backend < "$version_file"
fi

# Both backends use the same ports, so the new one could not start beside the old one.
[[ "$previous_backend" == "$backend" ]] || fail "$previous_backend is running: stop it first (README.md, \"Runbook\")"

# Before anything is changed: without the images the old version goes on. A version never changes, so what is already here is
# not asked for again.
echo "deploy: downloading $version"
run_compose "$version" pull --quiet --policy missing || fail 'the images could not be downloaded, nothing was changed'

# A migration is not taken back by a rollback, so the state before it is kept.
dump_file="$dump_folder/$(date -u +%Y-%m-%d-%H%M%S)-before-${version:0:12}.dump"
echo "deploy: saving the database to $dump_file"
run_compose "$version" up --detach --wait --wait-timeout "$timeout_seconds" db
run_compose "$version" exec -T db sh -c \
  'pg_dump --format=custom --no-unlogged-table-data -U "$POSTGRES_USER" "$POSTGRES_DB"' > "$dump_file.unfinished" ||
  fail 'the database could not be saved, the version was not changed'
mv "$dump_file.unfinished" "$dump_file"

echo "deploy: starting $version"

if ! start_version "$version"; then
  run_compose "$version" logs --tail 40 flyway "api-$backend" "web-$backend" >&2 || true

  [[ -n "$previous_version" ]] || fail "$version did not start, and there is no version before it"

  echo "deploy: $version did not start, going back to $previous_version" >&2
  start_version "$previous_version" || fail "$previous_version did not start either: the site is down"
  fail "$version did not start, $previous_version is running again"
fi

echo "$version $backend" > "$version_file"

# The names begin with the time, so the oldest ones come first.
dumps=("$dump_folder"/*.dump)
old_count=$((${#dumps[@]} - kept_dumps))

if ((old_count > 0)); then
  rm -- "${dumps[@]:0:old_count}"
fi

echo "deploy: $version is running with $backend${previous_version:+, before it: $previous_version}"
