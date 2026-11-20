import React from 'react';
import ReactDOM from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { ClerkProvider } from '@clerk/react';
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

  const clerkPublishableKey = import.meta.env.VITE_CLERK_PUBLISHABLE_KEY;
  if (!clerkPublishableKey) {
    throw new Error('VITE_CLERK_PUBLISHABLE_KEY is required to initialize authentication.');
  }

  ReactDOM.createRoot(document.getElementById('root')!).render(
    <ClerkProvider publishableKey={clerkPublishableKey} afterSignOutUrl="/">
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
    </ClerkProvider>
  );
}

bootstrap();
