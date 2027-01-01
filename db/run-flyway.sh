#!/bin/sh
# Starts Flyway with the password of handbook_reader (afterMigrate__reader_role.sql).
# Flyway puts the password into the text of the SQL before PostgreSQL sees it, so a quote in it would change the
# statement. The check must be here: inside the SQL it would be too late.
set -eu

reader_password="${HANDBOOK_READER_PASSWORD:-}"

case "$reader_password" in
  *[!a-zA-Z0-9]*)
    echo 'HANDBOOK_READER_PASSWORD may have only letters and digits. Make one with: openssl rand -hex 32' >&2
    exit 1
    ;;
esac

# In its debug mode Flyway prints every statement, the one with the password too.
for argument in "$@"; do
  if [ "$argument" = '-X' ] && [ -n "$reader_password" ]; then
    echo 'flyway -X would print HANDBOOK_READER_PASSWORD. Run it with an empty one: the role keeps its password.' >&2
    exit 1
  fi
done

# The placeholder ${reader_password}. Flyway started without this script stops, because the placeholder has no value.
export FLYWAY_PLACEHOLDERS_READER_PASSWORD="$reader_password"

exec flyway "$@"
