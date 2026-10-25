import { sendSmtpEmail } from './smtp.js';
import { sendResendEmail } from './resend.js';
import { sendPushNotification } from './pushStub.js';

/**
 * Pluggable multi-channel delivery dispatcher.
 * Off by default via env flags (EMAIL_DELIVERY_ENABLED, PUSH_DELIVERY_ENABLED).
 */
export async function dispatchDelivery({ to, userId, subject, title, body, html, data }) {
  const results = { email: null, push: null };

  if (process.env.EMAIL_DELIVERY_ENABLED === 'true' && to) {
    const provider = (process.env.EMAIL_DELIVERY_PROVIDER || 'smtp').toLowerCase();
    if (provider === 'resend') {
      results.email = await sendResendEmail({ to, subject: subject || title, html, text: body });
    } else {
      results.email = await sendSmtpEmail({ to, subject: subject || title, html, text: body });
    }
  }

  if (process.env.PUSH_DELIVERY_ENABLED === 'true' && userId) {
    results.push = await sendPushNotification({ userId, title, body, data });
  }

  return results;
}

export { sendSmtpEmail, sendResendEmail, sendPushNotification };
