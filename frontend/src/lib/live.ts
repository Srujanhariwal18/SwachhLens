import type { QueryClient } from '@tanstack/react-query';
import { mockMode } from './mocks/mockMode';
export async function startLive(cache: QueryClient) {
  if (mockMode) return;
  let pending = false;
  const refresh = () => {
    if (pending || document.hidden) return;
    pending = true;
    setTimeout(() => {
      pending = false;
      void cache.invalidateQueries(
        {
          predicate: (q) =>
            /report|vehicle|field|notification|bin|cleanup|stat|analytic|overview|worker|track/i.test(
              String(q.queryKey[0]),
            ),
          refetchType: 'active',
        },
        { cancelRefetch: false },
      );
    }, 1000);
  };
  document.addEventListener('visibilitychange', refresh);
  // Periodic reconciliation also handles missed events and non-Supabase installations.
  const timer = window.setInterval(refresh, 60000);
  const { VITE_SUPABASE_URL: url, VITE_SUPABASE_ANON_KEY: key } = import.meta.env;
  if (!url || !key) return;
  const { createClient } = await import('@supabase/supabase-js');
  const client = createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
  const channel = client
    .channel('refresh')
    .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'refresh_signal' }, refresh)
    .subscribe();
  if (import.meta.hot)
    import.meta.hot.dispose(() => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', refresh);
      void client.removeChannel(channel);
    });
}
