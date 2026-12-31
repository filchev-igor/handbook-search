import { describe, expect, it } from 'vitest';

import { chooseRequestId } from './choose-request-id';

const NEW_ID_PATTERN = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;

describe('chooseRequestId', () => {
  it.each(['4f1c9a0b7d2e4c6f8a1b3c5d7e9f0a2b', 'A-1', 'a'.repeat(64)])('keeps the received id %s', (receivedId) => {
    expect(chooseRequestId(receivedId)).toBe(receivedId);
  });

  it.each([
    { name: 'is missing', receivedId: undefined },
    { name: 'is empty', receivedId: '' },
    { name: 'is longer than 64 characters', receivedId: 'a'.repeat(65) },
    { name: 'has a line break', receivedId: 'a\nb' },
    { name: 'ends with a line break', receivedId: 'a\n' },
    { name: 'has a quote', receivedId: 'a"b' },
    { name: 'came twice', receivedId: ['a', 'b'] }
  ])('makes a new id when the received one $name', ({ receivedId }) => {
    expect(chooseRequestId(receivedId)).toMatch(NEW_ID_PATTERN);
  });

  it('makes another id every time', () => {
    expect(chooseRequestId(undefined)).not.toBe(chooseRequestId(undefined));
  });
});
