import { cleanup } from '@testing-library/react';
import { afterEach } from 'vitest';

/** jsdom has no layout, so nothing in it ever changes its size. */
class SilentResizeObserver implements ResizeObserver {
  observe() {
    return undefined;
  }

  unobserve() {
    return undefined;
  }

  disconnect() {
    return undefined;
  }
}

Object.assign(globalThis, { ResizeObserver: SilentResizeObserver });

// Testing Library cleans the page by itself only with global test functions, which we do not use.
afterEach(cleanup);
