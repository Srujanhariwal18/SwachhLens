import * as webpush from 'web-push';
import { query } from '../../config/database.js';
import { z } from 'zod';
const key = z.string().regex(/^[\w-]+$/);
export const subscription = z.object({
  endpoint: z
    .string()
    .max(1500)
    .url()
    .refine((value) => {
      if (!URL.canParse(value)) return false;
      const url = new URL(value);
      return (
        url.protocol === 'https:' &&
        !url.username &&
        !url.password &&
        !url.port &&
        /^(fcm\.googleapis\.com|updates\.push\.services\.mozilla\.com|([a-z0-9-]+\.)?push\.apple\.com|([a-z0-9-]+\.)?notify\.windows\.com)$/.test(
          url.hostname,
        )
      );
    }),
  keys: z.object({ auth: key.length(22), p256dh: key.length(87) }),
});
export async function sendPushNotification({ userId, id }) {
  const {
    VAPID_SUBJECT: subject,
    VAPID_PUBLIC_KEY: publicKey,
    VAPID_PRIVATE_KEY: privateKey,
  } = process.env;
  if (!subject || !publicKey || !privateKey) throw Error('Missing VAPID configuration');
  const { rows } = await query('SELECT endpoint,keys FROM push_subscriptions WHERE profile_id=$1', [
    userId,
  ]);
  for (const item of rows) {
    try {
      await webpush.sendNotification(subscription.parse(item), JSON.stringify({ id }), {
        vapidDetails: { subject, publicKey, privateKey },
        timeout: 10000,
        TTL: 3600,
      });
    } catch (e) {
      if (![404, 410].includes(e.statusCode)) throw e;
      await query('DELETE FROM push_subscriptions WHERE endpoint=$1 AND profile_id=$2', [
        item.endpoint,
        userId,
      ]);
    }
  }
  return { delivered: rows.length > 0, provider: 'web-push' };
}
