export async function sendResendEmail({ to, subject, text, id }) {
  const { EMAIL_FROM: from, RESEND_API_KEY: key } = process.env;
  if (!from || !key) throw Error('Missing Resend configuration');
  const response = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      Authorization: 'Bearer ' + key,
      'Content-Type': 'application/json',
      'Idempotency-Key': id,
    },
    body: JSON.stringify({ from, to: [to], subject, text }),
    signal: AbortSignal.timeout(12000),
  });
  if (!response.ok) throw Error('Resend rejected');
  return { delivered: true, provider: 'resend' };
}
