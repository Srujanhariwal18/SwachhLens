import {startLive} from './lib/live';
import React from 'react';
import ReactDOM from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { AuthProvider } from '@/features/auth/AuthProvider';
import { AppRoutes } from './routes';
import { ErrorBoundary } from '@/shared/components/ErrorBoundary';
import { initMocks } from '@/lib/mocks/browser';
import '@/styles/index.css';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 1000 * 30, // 30s cache
      refetchOnWindowFocus: false,
      retry: 1,
    },
  },
});

async function bootstrap() {
  // Initialize MSW Mock Service Worker in browser
  await initMocks();
  void startLive(queryClient).catch(() => console.warn('Live refresh unavailable.'));

  ReactDOM.createRoot(document.getElementById('root')!).render(
    <React.StrictMode>
      <ErrorBoundary>
        <QueryClientProvider client={queryClient}>
          <AuthProvider>
            <BrowserRouter>
              <AppRoutes />
            </BrowserRouter>
          </AuthProvider>
        </QueryClientProvider>
      </ErrorBoundary>
    </React.StrictMode>
  );
}

bootstrap();

