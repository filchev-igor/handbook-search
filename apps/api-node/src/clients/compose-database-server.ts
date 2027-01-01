// PostgreSQL in the service `db` of docker-compose.yml: pg_dump and pg_restore run in its container, so their version is
// always the one of the server. Compose reads .env itself, and the password never comes here.
import { z } from 'zod';

import type { DatabaseServer } from '@/types/backup';
import { TEST_DATABASE_SUFFIX } from '@/utils/is-test-database-url';

import type { RunCommand } from './run-command';

const COUNT_TABLES_QUERY = "SELECT count(*) FROM pg_tables WHERE schemaname = 'public'";
const LIST_DATABASES_QUERY = "SELECT datname FROM pg_database WHERE starts_with(datname, 'handbook') ORDER BY datname";

const COUNT_ROWS_QUERY =
  'SELECT (SELECT count(*) FROM documents), (SELECT count(*) FROM chunks), (SELECT count(embedding) FROM chunks)';

const rowCountsSchema = z.tuple([z.coerce.number().int(), z.coerce.number().int(), z.coerce.number().int()]);

type ServerOptions = {
  /** The folder with docker-compose.yml. */
  repositoryRoot: string;
  runCommand: RunCommand;
};

type ContainerCommand = {
  /** A shell command; `$1` is the first of the values. The shell knows POSTGRES_USER, we do not. */
  command: string;
  values: string[];
  inputPath?: string;
  outputPath?: string;
};

type Query = {
  databaseName: string;
  query: string;
};

export const createComposeDatabaseServer = ({ repositoryRoot, runCommand }: ServerOptions): DatabaseServer => {
  const runInContainer = ({ command, values, ...files }: ContainerCommand) => {
    const commandArguments = ['compose', 'exec', '-T', 'db', 'sh', '-c', command, 'sh', ...values];

    return runCommand({ program: 'docker', commandArguments, directory: repositoryRoot, ...files });
  };

  const readQuery = async ({ databaseName, query }: Query) => {
    const command = 'psql -U "$POSTGRES_USER" -v ON_ERROR_STOP=1 -At -d "$1" -c "$2"';
    const output = await runInContainer({ command, values: [databaseName, query] });

    return output.trim();
  };

  const listAllNames = async () => {
    const names = await readQuery({ databaseName: 'postgres', query: LIST_DATABASES_QUERY });

    return names.split('\n').filter(Boolean);
  };

  return {
    listDatabaseNames: async () => {
      const names = await listAllNames();

      return names.filter((name) => !name.endsWith(TEST_DATABASE_SUFFIX));
    },

    dumpDatabase: async ({ databaseName, filePath }) => {
      const command = 'pg_dump -U "$POSTGRES_USER" -Fc --exclude-table-data=answer_cache "$1"';

      await runInContainer({ command, values: [databaseName], outputPath: filePath });
    },

    countTables: async (databaseName) => {
      const names = await listAllNames();

      if (!names.includes(databaseName)) {
        return null;
      }

      const count = await readQuery({ databaseName, query: COUNT_TABLES_QUERY });

      return Number(count);
    },

    createDatabase: async (databaseName) => {
      await runInContainer({ command: 'createdb -U "$POSTGRES_USER" "$1"', values: [databaseName] });
    },

    restoreDatabase: async ({ databaseName, filePath }) => {
      // --no-privileges: a new server does not have the role handbook_reader yet.
      const command = 'pg_restore -U "$POSTGRES_USER" -d "$1" --single-transaction --no-privileges';

      await runInContainer({ command, values: [databaseName], inputPath: filePath });
    },

    migrateDatabase: async (databaseName) => {
      const databaseUrl = `FLYWAY_URL=jdbc:postgresql://db:5432/${databaseName}`;
      const commandArguments = ['compose', 'run', '--rm', '-e', databaseUrl, 'flyway', 'migrate'];

      await runCommand({ program: 'docker', commandArguments, directory: repositoryRoot });
    },

    countRows: async (databaseName) => {
      const row = await readQuery({ databaseName, query: COUNT_ROWS_QUERY });
      const [documents, chunks, vectors] = rowCountsSchema.parse(row.split('|'));

      return { documents, chunks, vectors };
    }
  };
};
