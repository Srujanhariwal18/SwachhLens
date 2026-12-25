import nodemailer from 'nodemailer';
export async function sendSmtpEmail({ to, subject, text }) {
  const { EMAIL_FROM: from, SMTP_HOST: host, SMTP_USER: user, SMTP_PASS: pass } = process.env;
  const port = Number(process.env.SMTP_PORT || 587);
  if (!from || !host || !user || !pass) throw Error('Missing SMTP configuration');
  const transport = nodemailer.createTransport({
    host,
    port,
    secure: port === 465,
    requireTLS: true,
    auth: { user, pass },
    connectionTimeout: 10000,
    socketTimeout: 15000,
  });
  const info = await transport.sendMail({ from, to: { address: to, name: '' }, subject, text });
  if (!info.accepted.length) throw Error('SMTP rejected');
  return { delivered: true, provider: 'smtp' };
}
