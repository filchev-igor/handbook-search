import { describe, expect, it } from 'vitest';

import { checkChunkSize } from './check-chunk-size';

describe('checkChunkSize', () => {
  it.each([
    { database: undefined, chunkSizeTokens: undefined },
    { database: undefined, chunkSizeTokens: 400 },
    { database: 'handbook', chunkSizeTokens: undefined },
    { database: 'handbook_chunks_200', chunkSizeTokens: 200 },
    { database: 'handbook_content_only', chunkSizeTokens: 400 }
  ])('allows the database $database with the size $chunkSizeTokens', (options) => {
    expect(() => {
      checkChunkSize(options);
    }).not.toThrow();
  });

  it.each([
    { database: undefined, chunkSizeTokens: 200, message: 'needs a database of its own' },
    { database: 'handbook', chunkSizeTokens: 200, message: 'needs a database of its own' },
    { database: 'handbook_chunks_200', chunkSizeTokens: undefined, message: 'say its chunk size' },
    { database: 'handbook_content_only', chunkSizeTokens: undefined, message: 'say its chunk size' },
    { database: 'handbook_chunks_200', chunkSizeTokens: 800, message: 'holds chunks of 200 tokens, not 800' }
  ])('refuses the database $database with the size $chunkSizeTokens', ({ message, ...options }) => {
    expect(() => {
      checkChunkSize(options);
    }).toThrow(message);
  });
});
