// The databases of this project only: `postgres` or a database of another project is never touched by a typing mistake.
const DATABASE_NAME_PATTERN = /^handbook(_[a-z0-9]+)*$/;

type DatabaseNameOptions = {
  databaseUrl: string;
  /** Without it the URL stays as it is. */
  databaseName: string | undefined;
};

export const checkDatabaseName = (databaseName: string) => {
  if (!DATABASE_NAME_PATTERN.test(databaseName)) {
    throw new Error('The name of the database must be "handbook" or start with "handbook_"');
  }
};

/** The same server, user and password with another database: for the experiments of the evals. */
export const replaceDatabaseName = ({ databaseUrl, databaseName }: DatabaseNameOptions) => {
  if (databaseName === undefined) {
    return databaseUrl;
  }

  checkDatabaseName(databaseName);

  // Resolved like a link on a page: a path that starts with `/` keeps the user, the password, the host and the port.
  const { search: parameters } = new URL(databaseUrl);
  const databasePath = `/${databaseName}${parameters}`;

  return new URL(databasePath, databaseUrl).href;
};
