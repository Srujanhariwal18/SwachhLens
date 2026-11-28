import { demoMode } from '@/features/auth/demoMode';



export async function initMocks() {
  if (!demoMode) {
    return;
  }

  const [{ setupWorker }, { handlers }] = await Promise.all([
    import('msw/browser'),
    import('./handlers'),
  ]);
  return setupWorker(...handlers).start({
    onUnhandledRequest(request, print) {
      const url = new URL(request.url);
      if (url.origin === window.location.origin && url.pathname.startsWith('/api/')) print.error();
    },
    serviceWorker: {
      url: '/mockServiceWorker.js',
    },
  });
}

