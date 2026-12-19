import test from 'node:test';
import assert from 'node:assert/strict';
import { request } from '../src/lib/api.js';

test('Firefox login preserves Origin under no-referrer and only targets the local API', async t => {
  const send = t.mock.method(globalThis, 'fetch', async () => new Response());
  await request('/api/login', { method: 'POST' });
  const [url, options] = send.mock.calls[0].arguments;
  assert.equal(url, 'https://localhost:5173/api/login');
  assert.equal(options.mode, 'cors');
  assert.equal(options.credentials, 'same-origin');
  assert.equal(options.redirect, 'error');
  assert.equal(options.headers.get('X-DeskHub-Request'), '1');
  for (const target of ['https://other.invalid/api/login', '//other.invalid/api/login', '/api/../outside']) {
    await assert.rejects(request(target, { method: 'POST' }), /Destino/);
  }
  assert.equal(send.mock.callCount(), 1);
});
