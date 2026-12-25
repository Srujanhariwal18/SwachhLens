import { sendSmtpEmail } from './smtp.js';
import { sendResendEmail } from './resend.js';
import { sendPushNotification } from './push.js';
import { query } from '../../config/database.js';

export async function dispatchDelivery(job) {
  const id = job.notification_id;
  if (job.channel === 'push') return sendPushNotification({ userId: job.recipient_id, id });
  const send = process.env.EMAIL_DELIVERY_PROVIDER === 'resend' ? sendResendEmail : sendSmtpEmail;
  return send({ id, to: job.email, subject: job.title, text: job.message });
}

// Claim committed rows atomically. The lease expires after a crash.
export async function drainQueue(send = dispatchDelivery) {
  const channels = ['email', 'push'].filter(
    (c) => process.env[c.toUpperCase() + '_DELIVERY_ENABLED'] === 'true',
  );
  await query(
    "DELETE FROM delivery_queue q USING notifications n WHERE n.id=q.notification_id AND n.created_at < now()-interval '1 day'",
  );
  if (!channels.length) return;
  const { rows } = await query(
    `WITH due AS (
 SELECT q.notification_id,q.channel FROM delivery_queue q JOIN notifications n ON n.id=q.notification_id
 JOIN profiles p ON p.id=n.recipient_id WHERE q.available_at<=now() AND q.attempts<5
 AND q.channel=ANY($1::text[]) AND p.is_active AND NOT n.is_read
 ORDER BY q.available_at LIMIT 10 FOR UPDATE OF q SKIP LOCKED)
 UPDATE delivery_queue q SET attempts=attempts+1, available_at=now()+interval '5 minutes'
 FROM due,notifications n,profiles p WHERE q.notification_id=due.notification_id AND q.channel=due.channel
 AND n.id=q.notification_id AND p.id=n.recipient_id
 RETURNING q.notification_id,q.channel,n.recipient_id,n.title,n.message,p.email`,
    [channels],
  );
  await Promise.all(
    rows.map(async (job) => {
      try {
        await send(job);
        await query('DELETE FROM delivery_queue WHERE notification_id=$1 AND channel=$2', [
          job.notification_id,
          job.channel,
        ]);
      } catch {
        console.warn('Delivery failed', job.channel, job.notification_id);
      }
    }),
  );
}
export function startDelivery() {
  const enabled = ['EMAIL_DELIVERY_ENABLED', 'PUSH_DELIVERY_ENABLED'].some(
    (k) => process.env[k] === 'true',
  );
  const run = async () => {
    try {
      await drainQueue();
    } catch {
      console.error('Notification queue unavailable. Check migrations.');
    } finally {
      setTimeout(run, enabled ? 15000 : 3600000).unref();
    }
  };
  void run();
}
