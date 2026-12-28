import { describe, expect, it } from 'vitest';

import { replaceDatabaseName } from './replace-database-name';

const DATABASE_URL = 'postgresql://user:p%40ss@127.0.0.1:5432/handbook?sslmode=disable';

describe('replaceDatabaseName', () => {
  it('changes only the name of the database', () => {
    const variantUrl = replaceDatabaseName({ databaseUrl: DATABASE_URL, databaseName: 'handbook_chunks_200' });

    expect(variantUrl).toBe('postgresql://user:p%40ss@127.0.0.1:5432/handbook_chunks_200?sslmode=disable');
  });

  it('keeps the URL without a name', () => {
    expect(replaceDatabaseName({ databaseUrl: DATABASE_URL, databaseName: undefined })).toBe(DATABASE_URL);
  });

  it.each(['postgres', '', 'other_handbook', 'handbook_a/b', 'handbook_A'])('refuses the name "%s"', (databaseName) => {
    expect(() => replaceDatabaseName({ databaseUrl: DATABASE_URL, databaseName })).toThrow('must be "handbook"');
  });
});
