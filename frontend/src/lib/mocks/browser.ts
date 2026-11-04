import { setupWorker } from 'msw/browser';
import { handlers } from './handlers';

export const worker = setupWorker(...handlers);

export async function initMocks() {
  // BACKEND-SWAP: In production with real backend, VITE_USE_MOCK will be false
  if (import.meta.env.VITE_USE_MOCK !== 'true') {
    return;
  }

  return worker.start({
    onUnhandledRequest: 'bypass',
    serviceWorker: {
      url: '/mockServiceWorker.js',
    },
  });
}

