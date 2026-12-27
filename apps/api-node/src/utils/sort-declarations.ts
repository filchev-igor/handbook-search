const DECLARATION_START = /^(?=export const )/m;

/**
 * Puts the `export const` blocks of a generated file in alphabetical order.
 * drizzle-kit pull lists tables in the order of PostgreSQL's catalog, which depends on the history of the database:
 * the same schema gives another file on a fresh database, and the drift check of the CI fails for nothing.
 * Tables may refer to a later table, because Drizzle reads references in a callback. An enum would have to come first.
 */
export const sortDeclarations = (source: string) => {
  const [header = '', ...declarations] = source.split(DECLARATION_START);
  const sortedDeclarations = declarations.map((declaration) => declaration.trim()).toSorted();
  const blocks = [header.trim(), ...sortedDeclarations].filter((block) => block.length > 0);

  return `${blocks.join('\n\n')}\n`;
};
