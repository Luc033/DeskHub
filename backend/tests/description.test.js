const test = require('node:test');
const assert = require('node:assert/strict');
const { randomUUID } = require('node:crypto');
const url = new URL(process.env.DATABASE_URL);
assert.equal(url.hostname, '127.0.0.1');
assert.equal(url.pathname, '/deskhub_test');
process.env.JWT_SECRET = randomUUID();
process.env.REFRESH_SECRET = randomUUID();
const db = require('../src/lib/prisma');
const jwt = require('jsonwebtoken');
const express = require('express');
test('Atalhos pessoais, concorrência, limite, autorização e constraints', async (t) => {
  const [user, other] = [randomUUID(), randomUUID()];
  const server = express()
    .use(express.json())
    .use('/api', require('../src/routers/routes'))
    .listen(0, '127.0.0.1');
  await require('node:events').once(server, 'listening');
  t.after(async () => {
    server.close();
    await db.user.deleteMany({ where: { id: { in: [user, other] } } });
    await db.$disconnect();
  });
  await db.user.createMany({
    data: [user, other].map((id) => ({
      id,
      name: 'Teste',
      email: id + '@example.invalid',
      password: '!',
    })),
  });
  const path = 'http://127.0.0.1:' + server.address().port + '/api/settings/description-shortcuts';
  const call = (method, body, id = '', owner = user) =>
    fetch(path + id, {
      method,
      body: JSON.stringify(body),
      headers: {
        'Content-Type': 'application/json',
        Authorization: 'Bearer ' + jwt.sign({ id: owner, role: 'user' }, process.env.JWT_SECRET),
      },
    });
  assert.equal((await fetch(path)).status, 401);
  assert.deepEqual(await (await call('GET')).json(), []);
  const data = { digit: 0, name: 'Fiscal', description: 'emissão de NF-e', active: false };
  for (const patch of [
    { name: ' ' },
    { digit: 10 },
    { digit: 1.2 },
    { description: 'x'.repeat(501) },
    { description: 'a\nb' },
    { modifier: 'alt' },
    { type: 'all' },
    { active: 0 },
    { userId: other },
  ])
    assert.equal((await call('POST', { ...data, ...patch })).status, 400);
  const results = await Promise.all([call('POST', data), call('POST', data)]);
  assert.deepEqual(results.map((r) => r.status).sort(), [201, 409]);
  const row = await results.find((r) => r.ok).json();
  assert.deepEqual(await (await call('GET', undefined, '', other)).json(), []);
  assert.equal((await call('POST', data, '', other)).status, 201);
  const id = '/' + row.id;
  assert.equal((await call('PUT', data, id, other)).status, 404);
  assert.equal((await call('DELETE', undefined, id, other)).status, 404);
  assert.equal((await call('PUT', { ...data, active: true, type: 'phone' }, id)).status, 200);
  for (const modifier of ['none', 'shift', 'ctrl_shift'])
    for (let digit = 0; digit < 10; digit++) {
      if (!digit && modifier === 'none') continue;
      assert.equal((await call('POST', { ...data, modifier, digit })).status, 201);
    }
  assert.equal((await call('POST', data)).status, 409);
  assert.equal((await call('PUT', { ...data, digit: 2 }, id)).status, 409);
  await db.$disconnect();
  const rows = await (await call('GET')).json();
  assert.equal(rows.length, 30);
  assert.equal(rows.find((r) => r.id === row.id).active, true);
  for (const patch of [
    { digit: 10 },
    { modifier: 'bad' },
    { type: 'invalid', digit: 3 },
    { name: ' ', digit: 2 },
  ])
    await assert.rejects(
      db.descriptionShortcut.create({ data: { ...data, userId: other, ...patch } }),
      /constraint/i,
    );
  assert.equal((await call('DELETE', undefined, id)).status, 204);
  assert.equal((await call('POST', data)).status, 201);
});
