const { test } = require('node:test');
const assert = require('node:assert/strict');
const { randomUUID } = require('node:crypto');
const { once } = require('node:events');

test('Console e administração respeitam o usuário autenticado e as revisões', async (t) => {
  const url = new URL(process.env.DATABASE_URL);
  assert.equal(url.hostname, '127.0.0.1');
  assert.equal(url.pathname, '/deskhub_test');
  process.env.JWT_SECRET = randomUUID();
  const db = require('../src/lib/prisma');
  const express = require('express');
  const { issue } = require('../src/lib/sessions');
  const { headers } = require('./browserSession');
  const app = express().use(express.json()).use('/api', require('../src/routers/routes'));
  const listener = app.listen(0, '127.0.0.1');
  await once(listener, 'listening');
  const ids = [randomUUID(), randomUUID()];
  t.after(async () => {
    listener.closeAllConnections();
    listener.close();
    await db.user.deleteMany({ where: { id: { in: ids } } });
    await db.$disconnect();
  });
  await db.user.createMany({
    data: ids.map((id, i) => ({
      id,
      email: id + '@example.invalid',
      name: id,
      password: '!',
      role: i ? 'user' : 'admin',
    })),
  });
  const [admin, member] = await Promise.all(ids.map((id) => issue(id)));
  async function api(token, path, status = 200, method = 'GET', body) {
    const res = await fetch('http://127.0.0.1:' + listener.address().port + '/api/' + path, {
      method,
      headers: { ...headers(token), 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    assert.equal(res.status, status, path);
    if (res.headers.get('content-type')?.includes('application/json')) return res.json();
  }
  const global = await api(admin, 'console');
  const own = await api(member, 'console');
  assert.equal(own.config, undefined);
  assert.equal(own.diagnostic, undefined);
  const preferences = { ...own.preferences, enabled: true, kind: 'bible' };
  await api(member, 'console', 403, 'PUT', {
    preferences,
    config: global.config,
    revision: global.revision,
  });
  await api(member, 'console/acquire', 403, 'POST');
  await api(member, 'console/collection/1', 403, 'PUT', { enabled: false });
  await api(member, 'console/collection?size=101', 400);
  await api(member, 'console', 400, 'PUT', { preferences: { ...preferences, minutes: 0 } });
  await api(member, 'console', 400, 'PUT', { preferences: { ...preferences, userId: ids[0] } });
  await api(member, 'console', 200, 'PUT', { preferences });
  await api(member, 'console', 409, 'PUT', { preferences });
  assert.equal((await api(admin, 'console/preferences')).enabled, false);
  assert.equal((await api(member, 'console/preferences')).enabled, true);
  await api(admin, 'users/' + ids[0], 400, 'DELETE');
  const name = randomUUID();
  const newUser = {
    name,
    email: name + '@example.invalid',
    password: 'Qa!' + randomUUID(),
    role: 'admin',
  };
  await api(member, 'users', 403, 'POST', newUser);
  const created = await api(admin, 'users', 201, 'POST', newUser);
  ids.push(created.id);
  assert.equal(created.role, 'admin');
  assert.equal(created.password, undefined);
  await api(admin, 'users/' + created.id, 204, 'DELETE');
});
