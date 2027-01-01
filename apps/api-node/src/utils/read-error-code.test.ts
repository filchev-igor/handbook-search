import { describe, expect, it } from 'vitest';

import { readErrorCode } from './read-error-code';

const createCodedError = (code: string) => {
  return Object.assign(new Error('the text of an answer'), { code });
};

describe('readErrorCode', () => {
  it.each([
    { name: 'the code of the error', error: createCodedError('ECONNREFUSED'), expectedCode: 'ECONNREFUSED' },
    {
      name: 'the code of its cause',
      error: new Error('Failed query', { cause: createCodedError('42P01') }),
      expectedCode: '42P01'
    },
    {
      name: 'the name when there is no code',
      error: new TypeError('the text of an answer'),
      expectedCode: 'TypeError'
    },
    { name: 'a fixed word for a thrown value', error: 'the text of an answer', expectedCode: 'unknown' }
  ])('gives $name', ({ error, expectedCode }) => {
    expect(readErrorCode(error)).toBe(expectedCode);
  });
});
