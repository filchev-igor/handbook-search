import { describe, expect, it } from 'vitest';

import { ConfigError, parseConfig } from './config';

type EnvironmentOverrides = Record<string, string | undefined>;

const createEnvironment = (overrides: EnvironmentOverrides = {}) => {
  return {
    DATABASE_URL: 'postgresql://handbook:secret-password@127.0.0.1:5432/handbook',
    ...overrides
  };
};

describe('parseConfig', () => {
  it('applies defaults when only the required settings are given', () => {
    const config = parseConfig(createEnvironment());

    expect(config).toEqual({
      ALLOWED_HOSTNAMES: ['localhost', '127.0.0.1'],
      API_HOST: '127.0.0.1',
      // eslint-disable-next-line unicorn/numeric-separators-style -- a port is an identifier, written as is
      API_PORT: 3000,
      DATABASE_URL: 'postgresql://handbook:secret-password@127.0.0.1:5432/handbook',
      LOG_LEVEL: 'info',
      EMBEDDING_PROVIDER: 'gemini',
      EMBEDDING_TEXT_FORMAT: 'heading-content',
      RELEVANCE_THRESHOLD: 0.65,
      ANSWER_PART_LIMIT: 5,
      ANSWER_CACHE_TTL_SECONDS: 86_400,
      EXPOSE_USAGE: false,
      LLM_PROVIDER: 'gemini',
      OLLAMA_URL: 'http://127.0.0.1:11434',
      LARAVEL_API_URL: 'http://127.0.0.1:8000',
      BACKUP_REPOSITORY: 'filchev-igor/handbook-search-backups'
    });
  });

  it('turns the port from text into a number', () => {
    const config = parseConfig(createEnvironment({ API_PORT: '4000' }));

    // eslint-disable-next-line unicorn/numeric-separators-style -- a port is an identifier, written as is
    expect(config.API_PORT).toBe(4000);
  });

  it('reads the allowed hostnames as a list, in lower case', () => {
    const config = parseConfig(createEnvironment({ ALLOWED_HOSTNAMES: ' Handbook.Example.com  127.0.0.1 ' }));

    expect(config.ALLOWED_HOSTNAMES).toEqual(['handbook.example.com', '127.0.0.1']);
  });

  it.each([
    { name: 'is empty', hostnames: ' ' },
    { name: 'has a comma', hostnames: 'localhost,127.0.0.1' },
    { name: 'has a port', hostnames: 'localhost:3000' },
    { name: 'has a scheme', hostnames: 'https://example.com' },
    { name: 'has a wildcard', hostnames: '*.example.com' },
    { name: 'would break the config of Nginx', hostnames: 'localhost; return 200' }
  ])('refuses the allowed hostnames when the list $name', ({ hostnames }) => {
    const environment = createEnvironment({ ALLOWED_HOSTNAMES: hostnames });

    expect(() => parseConfig(environment)).toThrow(/ALLOWED_HOSTNAMES/);
  });

  it('names a missing setting in the error', () => {
    const environment = createEnvironment({ DATABASE_URL: undefined });

    expect(() => parseConfig(environment)).toThrow(ConfigError);
    expect(() => parseConfig(environment)).toThrow(/DATABASE_URL/);
  });

  it('refuses a database URL that is not PostgreSQL', () => {
    const environment = createEnvironment({ DATABASE_URL: 'mysql://user@127.0.0.1/handbook' });

    expect(() => parseConfig(environment)).toThrow(/DATABASE_URL/);
  });

  it('refuses a port outside the valid range', () => {
    const environment = createEnvironment({ API_PORT: '70000' });

    expect(() => parseConfig(environment)).toThrow(/API_PORT/);
  });

  it('refuses an empty relevance threshold instead of reading it as 0', () => {
    const environment = createEnvironment({ RELEVANCE_THRESHOLD: '' });

    expect(() => parseConfig(environment)).toThrow(/RELEVANCE_THRESHOLD/);
  });

  it('reads EXPOSE_USAGE=false as false, not as a text that is true', () => {
    const config = parseConfig(createEnvironment({ EXPOSE_USAGE: 'false' }));

    expect(config.EXPOSE_USAGE).toBe(false);
  });

  it.each(['0', '21', '2.5'])('refuses %s parts for an answer', (partLimit) => {
    const environment = createEnvironment({ ANSWER_PART_LIMIT: partLimit });

    expect(() => parseConfig(environment)).toThrow(/ANSWER_PART_LIMIT/);
  });

  it.each(['-1', '1.5', '86400000'])('refuses a cache time of %s seconds', (ttlSeconds) => {
    const environment = createEnvironment({ ANSWER_CACHE_TTL_SECONDS: ttlSeconds });

    expect(() => parseConfig(environment)).toThrow(/ANSWER_CACHE_TTL_SECONDS/);
  });

  it.each(['LLM_PROVIDER', 'EMBEDDING_PROVIDER'])('refuses a fake %s on the main database', (settingName) => {
    const environment = createEnvironment({ [settingName]: 'fake' });

    expect(() => parseConfig(environment)).toThrow(/DATABASE_URL: a fake provider/);
  });

  it('accepts fake providers on a test database', () => {
    const DATABASE_URL = 'postgresql://handbook@127.0.0.1:5432/handbook_test';
    const config = parseConfig({ DATABASE_URL, LLM_PROVIDER: 'fake', EMBEDDING_PROVIDER: 'fake' });

    expect(config).toMatchObject({ LLM_PROVIDER: 'fake', EMBEDDING_PROVIDER: 'fake' });
  });

  it('never puts the value of a setting into the error', () => {
    const environment = createEnvironment({ DATABASE_URL: 'mysql://user:secret-password@127.0.0.1/handbook' });

    expect(() => parseConfig(environment)).not.toThrow(/secret-password/);
  });
});
