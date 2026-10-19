import { test, describe, before, after } from 'node:test';
import assert from 'node:assert/strict';
import app from '../src/app.js';

let server;
let baseUrl;

before(async () => {
  server = app.listen(0);
  await new Promise((resolve) => server.once('listening', resolve));
  const address = server.address();
  baseUrl = `http://127.0.0.1:${address.port}`;
});

after(async () => {
  await new Promise((resolve, reject) => {
    server.close((err) => (err ? reject(err) : resolve()));
  });
});

describe('Centralized error handling', () => {
  test('returns generic error response for malformed JSON request bodies without leaking stack traces', async () => {
    const response = await fetch(`${baseUrl}/health`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: '{"invalid-json: malformed',
    });

    assert.equal(response.status, 400);
    assert.match(response.headers.get('content-type') || '', /application\/json/);

    const data = await response.json();
    assert.equal(data.status, 'error');
    assert.ok(typeof data.message === 'string');
    assert.ok(typeof data.timestamp === 'string');

    // Verify sensitive internals are not exposed
    const rawBody = JSON.stringify(data);
    assert.equal(rawBody.includes('SyntaxError:'), false);
    assert.equal(rawBody.includes('node_modules'), false);
    assert.equal(rawBody.includes('at Layer.'), false);
  });

  test('returns generic 403 error for disallowed CORS origins without leaking headers or internal details', async () => {
    const response = await fetch(`${baseUrl}/health`, {
      method: 'GET',
      headers: {
        Origin: 'https://malicious-site.example.com',
      },
    });

    assert.equal(response.status, 403);
    assert.match(response.headers.get('content-type') || '', /application\/json/);

    const data = await response.json();
    assert.equal(data.status, 'error');
    assert.equal(data.message, 'Not allowed by CORS');
    assert.ok(typeof data.timestamp === 'string');

    const rawBody = JSON.stringify(data);
    assert.equal(rawBody.includes('stack'), false);
    assert.equal(rawBody.includes('node_modules'), false);
  });
});
