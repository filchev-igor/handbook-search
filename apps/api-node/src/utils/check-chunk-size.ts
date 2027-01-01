import { CHUNK_SIZE_TOKENS } from './chunk-page';

export const MAIN_DATABASE = 'handbook';
// `handbook_chunks_800` promises chunks of 800 tokens.
const SIZE_IN_NAME_PATTERN = /^handbook_chunks_(\d+)$/;

type ChunkSizeOptions = {
  /** Without it, the main database. */
  database: string | undefined;
  /** Without it, CHUNK_SIZE_TOKENS. */
  chunkSizeTokens: number | undefined;
};

/**
 * Throws when an ingest would cut the pages of a database by a size that is not its own: another size replaces every
 * chunk, and the vectors, which cost money, go with them.
 */
export const checkChunkSize = ({ database = MAIN_DATABASE, chunkSizeTokens }: ChunkSizeOptions) => {
  if (database === MAIN_DATABASE) {
    if (chunkSizeTokens !== undefined && chunkSizeTokens !== CHUNK_SIZE_TOKENS) {
      throw new Error('Another chunk size needs a database of its own: add --database handbook_chunks_<size>');
    }

    return;
  }

  if (chunkSizeTokens === undefined) {
    const message = `The database ${database} is not the main one: say its chunk size with --chunk-size <tokens>`;

    throw new Error(message);
  }

  const sizeInName = SIZE_IN_NAME_PATTERN.exec(database)?.[1];

  if (sizeInName !== undefined && Number(sizeInName) !== chunkSizeTokens) {
    const message = `The database ${database} holds chunks of ${sizeInName} tokens, not ${String(chunkSizeTokens)}`;

    throw new Error(message);
  }
};
