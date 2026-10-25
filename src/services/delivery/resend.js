/**
 * Resend Delivery Provider
 */
export async function sendResendEmail({ to, subject, html: _html, text: _text }) {
  if (process.env.EMAIL_DELIVERY_ENABLED !== 'true') {
    return { delivered: false, reason: 'EMAIL_DELIVERY_ENABLED is not true' };
  }

  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) {
    return { delivered: false, reason: 'RESEND_API_KEY not configured' };
  }

  // Delivery simulation / API hook
  return { delivered: true, provider: 'resend', to, subject };
}
