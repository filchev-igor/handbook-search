import { QueryClient } from '@tanstack/react-query';

export const createQueryClient = () => {
  return new QueryClient({
    defaultOptions: {
      queries: { retry: false },
      // `always`: by default a mutation waits in silence while the browser says it is offline; we show an error instead.
      mutations: { retry: false, networkMode: 'always' }
    }
  });
};
