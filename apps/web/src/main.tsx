import './zodSettings';
import './index.css';

import { QueryClientProvider } from '@tanstack/react-query';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';

import { createQueryClient } from '@/ui/api/createQueryClient';

import { App } from './App';

const rootElement = document.getElementById('root');
const queryClient = createQueryClient();

if (!rootElement) {
  throw new Error('index.html has no element with the id "root"');
}

createRoot(rootElement).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <App />
    </QueryClientProvider>
  </StrictMode>
);
