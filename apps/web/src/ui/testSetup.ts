import { cleanup } from '@testing-library/react';
import { afterEach } from 'vitest';

// Testing Library cleans the page by itself only with global test functions, which we do not use.
afterEach(cleanup);
