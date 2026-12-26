import { describe, expect, it } from 'vitest';

import { buildPageUrl } from './build-page-url';

describe('buildPageUrl', () => {
  it.each([
    ['handbook/support/_index.md', 'https://handbook.gitlab.com/handbook/support/'],
    ['handbook/support/advanced-topics/index.md', 'https://handbook.gitlab.com/handbook/support/advanced-topics/'],
    ['handbook/support/channels.md', 'https://handbook.gitlab.com/handbook/support/channels/'],
    ['handbook/support/On Call.md', 'https://handbook.gitlab.com/handbook/support/on-call/'],
    ['handbook/support/my_index.md', 'https://handbook.gitlab.com/handbook/support/my_index/'],
    ['_index.md', 'https://handbook.gitlab.com/']
  ])('%s → %s', (sourcePath, url) => {
    expect(buildPageUrl(sourcePath)).toBe(url);
  });
});
