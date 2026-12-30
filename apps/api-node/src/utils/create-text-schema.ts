import { z } from 'zod';

import { trimText } from './trim-text';

/**
 * A text of a request, by the rules of contract/openapi.yaml and the same as in Laravel.
 * The length is counted in characters of Unicode: `length` and `z.max()` count an emoji as two.
 */
export const createTextSchema = (maxLength: number) => {
  // `Array.from` splits a string into whole characters, not into units of UTF-16.
  const hasAllowedLength = (text: string) => Array.from(text).length <= maxLength;

  return (
    z
      .string()
      .overwrite(trimText)
      .min(1)
      // Half of an emoji cannot be written in UTF-8, so neither PostgreSQL nor a provider could take it.
      .refine((text) => text.isWellFormed())
      .refine(hasAllowedLength)
  );
};
