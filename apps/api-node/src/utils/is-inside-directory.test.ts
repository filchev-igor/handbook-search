import { describe, expect, it } from 'vitest';

import { isInsideDirectory } from './is-inside-directory';

describe('isInsideDirectory', () => {
  it.each([
    ['/assets/includes', true],
    ['/assets/includes/team/file.md', true],
    ['/assets/includes/..file.md', true],
    ['/assets/includes-old/file.md', false],
    ['/assets', false],
    ['/assets/includes/../secret.md', false],
    ['/etc/passwd', false]
  ])('%s → %s', (targetPath, isInside) => {
    expect(isInsideDirectory({ directory: '/assets/includes', targetPath })).toBe(isInside);
  });
});
