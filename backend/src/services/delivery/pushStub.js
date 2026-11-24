/**
 * Pluggable Push Notification Stub (e.g. Firebase Cloud Messaging / Web Push)
 */
export async function sendPushNotification({ userId, title, body: _body, data: _data }) {
  if (process.env.PUSH_DELIVERY_ENABLED !== 'true') {
    return { delivered: false, reason: 'PUSH_DELIVERY_ENABLED is not true' };
  }

  // Push delivery hook
  return { delivered: true, provider: 'pushStub', userId, title };
}
