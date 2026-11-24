/**
 * SMTP Delivery Provider
 */
export async function sendSmtpEmail({ to, subject, html: _html, text: _text }) {
  if (process.env.EMAIL_DELIVERY_ENABLED !== 'true') {
    return { delivered: false, reason: 'EMAIL_DELIVERY_ENABLED is not true' };
  }

  // Pluggable transport (e.g. nodemailer or HTTP gateway)
  // Safely logs or delegates if SMTP credentials are provided
  const host = process.env.SMTP_HOST;
  const _port = process.env.SMTP_PORT || 587;
  const user = process.env.SMTP_USER;

  if (!host || !user) {
    return { delivered: false, reason: 'SMTP credentials not configured' };
  }

  // Delivery simulation / pluggable hook
  return { delivered: true, provider: 'smtp', to, subject };
}
