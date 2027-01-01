-- The role of both APIs in production: it reads the handbook and writes only the cache of answers.
-- Flyway runs this file after every `migrate`, also when there was nothing to migrate, so it must be safe to repeat.
-- Not a versioned migration: a role belongs to the whole server and is not in the backup of a database.

-- A server that logs every statement must not log the next one. Only a superuser may change these settings.
DO $$
BEGIN
  IF (SELECT rolsuper FROM pg_roles WHERE rolname = current_user) THEN
    SET LOCAL log_statement = 'none';
    SET LOCAL log_min_duration_statement = -1;
  END IF;
END
$$;

-- The only line with the password, and it cannot fail: db/run-flyway.sh lets only letters and digits through.
-- Flyway and PostgreSQL print the text of a statement that failed. Not a SELECT: Flyway prints its result.
SET LOCAL handbook.reader_password = '${reader_password}';

DO $$
DECLARE
  reader_password text := current_setting('handbook.reader_password');
BEGIN
  -- PostgreSQL has no CREATE ROLE IF NOT EXISTS.
  IF NOT EXISTS (SELECT FROM pg_roles WHERE rolname = 'handbook_reader') THEN
    CREATE ROLE handbook_reader;
  END IF;

  -- Without a password in the environment the old one stays; a new role then has none and cannot log in with one.
  IF reader_password <> '' THEN
    BEGIN
      EXECUTE format('ALTER ROLE handbook_reader PASSWORD %L', reader_password);
    EXCEPTION WHEN OTHERS THEN
      -- The error of PostgreSQL repeats the statement with the password, so it gives way to this one.
      RAISE EXCEPTION 'The password of handbook_reader was not changed (SQLSTATE %)', SQLSTATE;
    END;
  END IF;
END
$$;

ALTER ROLE handbook_reader LOGIN;

-- From zero each time, so a right removed from this file is also removed in the database.
-- A new table is closed to the role until it is named here.
REVOKE ALL ON ALL TABLES IN SCHEMA public FROM handbook_reader;
GRANT USAGE ON SCHEMA public TO handbook_reader;
GRANT SELECT ON documents, chunks TO handbook_reader;
GRANT SELECT, INSERT, UPDATE, DELETE ON answer_cache TO handbook_reader;
