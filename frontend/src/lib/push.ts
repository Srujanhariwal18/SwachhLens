import { apiClient } from './api/client';
const key = import.meta.env.VITE_VAPID_PUBLIC_KEY;
export async function enablePush() {
  if (
    !key ||
    !('serviceWorker' in navigator) ||
    !('PushManager' in window) ||
    !('Notification' in window)
  )
    return;
  if ((await Notification.requestPermission()) !== 'granted') return;
  const reg = await navigator.serviceWorker.register('/waste-push.js', { scope: '/waste-push/' });
  const worker = reg.installing ?? reg.waiting;
  if (!reg.active && worker) {
    await new Promise<void>((resolve, reject) => {
      const changed = () => {
        if (worker.state === 'activated' || worker.state === 'redundant') {
          worker.removeEventListener('statechange', changed);
          if (worker.state === 'activated') resolve();
          else reject(new Error('Push worker unavailable'));
        }
      };
      worker.addEventListener('statechange', changed);
      changed();
    });
  }
  const sub =
    (await reg.pushManager.getSubscription()) ??
    (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: key }));
  await apiClient('/notifications/push', { method: 'PUT', body: JSON.stringify(sub) });
}
export async function stopPush() {
  if (!key || !('serviceWorker' in navigator)) return;
  const reg = await navigator.serviceWorker.getRegistration('/waste-push/');
  if (reg?.scope.endsWith('/waste-push/'))
    await (await reg.pushManager.getSubscription())?.unsubscribe();
}
