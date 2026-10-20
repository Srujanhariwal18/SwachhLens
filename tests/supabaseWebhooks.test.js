import { test, describe, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { handleRequest, setWebhookVerifier, resetWebhookVerifier } from '../supabase/functions/clerk-webhook/index.ts';
import { setDbClient, resetDbClient } from '../supabase/functions/_shared/db.ts';

const testEnv = {
  NODE_ENV: 'test',
  FRONTEND_ORIGINS: 'https://waste-monitoring.vercel.app,http://localhost:5173',
  CLERK_WEBHOOK_SECRET: 'whsec_sample_secret',
};

describe('Supabase Edge Function: clerk-webhook', () => {
  beforeEach(() => {
    resetWebhookVerifier();
    resetDbClient();
  });

  afterEach(() => {
    resetWebhookVerifier();
    resetDbClient();
  });

  test('user.created webhook idempotently inserts profile with citizen role', async () => {
    setWebhookVerifier((rawBody, headers, secret) => {
      return {
        type: 'user.created',
        data: {
          id: 'user_clerk_12345',
          email_addresses: [{ id: 'email_1', email_address: 'citizen@example.com' }],
          primary_email_address_id: 'email_1',
          first_name: 'Jane',
          last_name: 'Doe',
          phone_numbers: [{ id: 'phone_1', phone_number: '+919876543210' }],
          primary_phone_number_id: 'phone_1',
        },
      };
    });

    let insertedProfile = null;
    setDbClient({
      query: async (sql, params) => {
        if (sql.includes('INSERT INTO profiles')) {
          insertedProfile = {
            id: '12345678-1234-1234-1234-123456789abc',
            clerk_user_id: params[0],
            email: params[1],
            full_name: params[2],
            phone_number: params[3],
            role: 'citizen',
            is_active: true,
          };
          return { rows: [insertedProfile] };
        }
        return { rows: [] };
      },
    });

    const req = new Request('https://edge.example.com/clerk-webhook', {
      method: 'POST',
      headers: {
        'svix-id': 'msg_123',
        'svix-timestamp': '123456789',
        'svix-signature': 'v1,test_signature',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ type: 'user.created' }),
    });

    const res = await handleRequest(req, testEnv);
    assert.equal(res.status, 200);
    const body = await res.json();
    assert.equal(body.status, 'success');
    assert.equal(body.event, 'user.created');
    assert.equal(body.data.clerk_user_id, 'user_clerk_12345');
    assert.equal(body.data.role, 'citizen');
    assert.equal(insertedProfile.full_name, 'Jane Doe');
  });

  test('user.updated updates profile contact without touching role', async () => {
    setWebhookVerifier(() => {
      return {
        type: 'user.updated',
        data: {
          id: 'user_clerk_12345',
          email_addresses: [{ id: 'email_1', email_address: 'updated@example.com' }],
          primary_email_address_id: 'email_1',
          first_name: 'Jane',
          last_name: 'Smith',
        },
      };
    });

    setDbClient({
      query: async (sql, params) => {
        if (sql.includes('UPDATE profiles')) {
          return {
            rows: [{
              id: '12345678-1234-1234-1234-123456789abc',
              clerk_user_id: params[0],
              email: params[1],
              full_name: params[2],
              role: 'citizen',
              is_active: true,
            }],
          };
        }
        return { rows: [] };
      },
    });

    const req = new Request('https://edge.example.com/clerk-webhook', {
      method: 'POST',
      headers: {
        'svix-id': 'msg_123',
        'svix-timestamp': '123456789',
        'svix-signature': 'v1,test_signature',
      },
      body: JSON.stringify({ type: 'user.updated' }),
    });

    const res = await handleRequest(req, testEnv);
    assert.equal(res.status, 200);
    const body = await res.json();
    assert.equal(body.status, 'success');
    assert.equal(body.data.full_name, 'Jane Smith');
    assert.equal(body.data.role, 'citizen');
  });

  test('user.deleted soft-deactivates profile (is_active = FALSE)', async () => {
    setWebhookVerifier(() => {
      return {
        type: 'user.deleted',
        data: {
          id: 'user_clerk_12345',
        },
      };
    });

    setDbClient({
      query: async (sql, params) => {
        if (sql.includes('UPDATE profiles') && sql.includes('is_active = FALSE')) {
          return {
            rows: [{
              id: '12345678-1234-1234-1234-123456789abc',
              clerk_user_id: params[0],
              is_active: false,
            }],
          };
        }
        return { rows: [] };
      },
    });

    const req = new Request('https://edge.example.com/clerk-webhook', {
      method: 'POST',
      headers: {
        'svix-id': 'msg_123',
        'svix-timestamp': '123456789',
        'svix-signature': 'v1,test_signature',
      },
      body: JSON.stringify({ type: 'user.deleted' }),
    });

    const res = await handleRequest(req, testEnv);
    assert.equal(res.status, 200);
    const body = await res.json();
    assert.equal(body.status, 'success');
    assert.equal(body.data.is_active, false);
  });
});
