import { test } from 'node:test';
import assert from 'node:assert/strict';
import nodemailer from 'nodemailer';
import * as webpush from 'web-push';
import { sendSmtpEmail } from '../src/services/delivery/smtp.js';
import { sendResendEmail } from '../src/services/delivery/resend.js';
import { subscription } from '../src/services/delivery/push.js';
const message = { id: 'test-id', to: 'person@example.org', subject: 'Test', text: 'Report updated' };
process.env.EMAIL_FROM = 'sender@example.org';
test('SMTP requires acceptance and sends the message over a TLS transport', async (t) => {
  Object.assign(process.env, { SMTP_HOST: 'smtp.invalid', SMTP_USER: 'test', SMTP_PASS: 'example' });
  t.mock.method(nodemailer, 'createTransport', (options) => {
    assert.equal(options.requireTLS, true);
    return {
      sendMail: async (m) => {
        assert.equal(m.text, message.text);
        return { accepted: [message.to] };
      },
    };
  });
  assert.ok((await sendSmtpEmail(message)).delivered);
});
test('Resend uses the notification ID and rejects unsuccessful responses', async (t) => {
  process.env.RESEND_API_KEY = 'placeholder';
  t.mock.method(globalThis, 'fetch', async (url, init) => {
    assert.equal(url, 'https://api.resend.com/emails');
    assert.equal(init.headers['Idempotency-Key'], message.id);
    return new Response(null, { status: 429 });
  });
  await assert.rejects(sendResendEmail(message), /Resend rejected/);
});
test('only supported push endpoints are accepted', () => {
  const keys = { p256dh: webpush.generateVAPIDKeys().publicKey, auth: 'A'.repeat(22) };
  assert.ok(
    subscription.safeParse({ endpoint: 'https://fcm.googleapis.com/fcm/send/example', keys }).success,
  );
  for (const endpoint of [
    'https://example.org',
    'http://fcm.googleapis.com',
    'https://fcm.googleapis.com.example.org',
  ])
    assert.equal(subscription.safeParse({ endpoint, keys }).success, false);
});
