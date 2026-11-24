import { setupWorker } from 'msw/browser';
import { handlers } from './handlers';
import { demoMode } from '@/features/auth/demoMode';

export const worker = setupWorker(...handlers);

export async function initMocks() {
  if (!demoMode) {
    return;
  }

  return worker.start({
    onUnhandledRequest(request, print) {
      const url = new URL(request.url);
      if (url.origin === window.location.origin && url.pathname.startsWith('/api/')) print.error();
    },
    serviceWorker: {
      url: '/mockServiceWorker.js',
    },
  });
}

