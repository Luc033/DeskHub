const test = require('node:test');
const assert = require('node:assert/strict');
const { randomUUID } = require('node:crypto');
const express = require('express');
const jwt = require('jsonwebtoken');
const url = new URL(process.env.DATABASE_URL);
assert.equal(url.hostname, '127.0.0.1');
assert.equal(url.pathname, '/deskhub_test');
process.env.JWT_SECRET = randomUUID();
process.env.REFRESH_SECRET = randomUUID();
const db = require('../src/lib/prisma');
test('Histórico, revisão concorrente e exclusão seletiva entre dias e tipos', async (t) => {
  const a = randomUUID(),
    b = randomUUID();
  const server = express()
    .use(express.json({ verify: require('../src/controllers/KpiHistory').verifyNumbers }))
    .use(require('../src/routers/routes'))
    .listen(0, '127.0.0.1');
  await require('events').once(server, 'listening');
  t.after(async () => {
    server.close();
    const where = { userId: { in: [a, b] } };
    await db.dailyKpi.deleteMany({ where });
    await db.attendance.deleteMany({ where });
    await db.user.deleteMany({ where: { id: { in: [a, b] } } });
    await db.$disconnect();
  });
  await db.user.createMany({
    data: [a, b].map((id) => ({ id, email: id + '@example.invalid', password: '!', name: 'Teste' })),
  });
  const request = (body, route = 'preview', id = a, method = 'POST') =>
    fetch(
      'http://127.0.0.1:' +
        server.address().port +
        '/' +
        (['apply', 'preview'].includes(route) ? 'settings/kpi/history/' : '') +
        route,
      {
        method,
        headers: {
          'Content-Type': 'application/json',
          Authorization: 'Bearer ' + jwt.sign({ id, role: 'user' }, process.env.JWT_SECRET),
        },
        body: typeof body === 'string' ? body : JSON.stringify(body),
      },
    );
  const data = {
    from: '2024-03-01',
    to: '2024-03-04',
    skipWeekends: true,
    values: { missedCalls: 0, pausesMins: 150 },
  };
  assert.equal((await request(JSON.stringify(data).replace('150', '15e1'))).status, 400);
  for (const patch of [
    { from: '2024-02-30' },
    { to: '9999-01-01' },
    { to: '2023-03-01' },
    { to: '2025-03-02' },
    { userId: b },
    { mode: 'add' },
    { values: {} },
    { values: { pausesMins: 1441 } },
    { values: { missedCalls: 1.5 } },
    { values: { missedCalls: -1 } },
    { values: { missedCalls: 2147483648 } },
    { values: { tickets: 4 } },
  ])
    assert.equal((await request({ ...data, ...patch })).status, 400);
  const review = async (d) => {
    const res = await request(d);
    assert.equal(res.status, 200);
    return res.json();
  };
  const preview = await review(data);
  assert.equal(preview.created, 2);
  assert.equal(preview.totals.pausesMins, 300);
  const count = () => db.dailyKpi.count({ where: { userId: a } });
  assert.equal(await count(), 0);
  const apply = { ...data, token: preview.token };
  assert.equal((await request(apply, 'apply', b)).status, 409);
  assert.equal((await request(apply, 'apply')).status, 200);
  assert.equal((await request(apply, 'apply')).status, 409);
  const change = { ...data, skipWeekends: false, values: { missedCalls: 2 } };
  const info = await review(change);
  assert.equal(info.preserved, 2);
  assert.equal(info.totals.missedCalls, 4);
  change.mode = 'replace';
  const before = await review(change);
  assert.equal(before.updated, 2);
  await db.dailyKpi.updateMany({ where: { userId: a }, data: { pausesMins: 1440 } });
  assert.equal((await request({ ...change, token: before.token }, 'apply')).status, 409);
  assert.equal(await count(), 2);
  assert.equal((await request({ ...change, token: (await review(change)).token }, 'apply')).status, 200);
  assert.equal(await count(), 4);
  assert.equal(await db.dailyKpi.count({ where: { userId: a, pausesMins: 1440, missedCalls: 2 } }), 2);
  const today = new Date().toLocaleDateString('sv-SE', { timeZone: 'America/Sao_Paulo' });
  const single = { from: today, to: today, values: { pausesMins: 0 } };
  assert.equal((await request({ ...single, token: (await review(single)).token }, 'apply')).status, 200);
  assert.equal((await request({ base: null, missedCalls: 1 }, 'kpis')).status, 409);
  const create = (type, userId = a, openedAt = new Date()) =>
    db.attendance.create({ data: { userId, type, openedAt } });
  const x = await create('phone'),
    y = await create('ticket', a, new Date('2024-02-20')),
    z = await create('phone'),
    foreign = await create('phone', b);
  const list = () => request(undefined, 'attendances', a, 'GET').then((r) => r.json());
  let rows = await list();
  const remove = (...ids) =>
    request(
      { ids, revisions: ids.map((id) => rows.find((r) => r.id === id)?.revision || '0') },
      'attendances/batch',
      a,
      'DELETE',
    );
  for (const ids of [[], [x.id, x.id], ['bad'], Array.from({ length: 201 }, () => randomUUID())])
    assert.equal((await remove(...ids)).status, 400);
  for (const id of [foreign.id, randomUUID()]) assert.equal((await remove(x.id, id)).status, 409);
  await db.attendance.update({ where: { id: y.id }, data: { notes: 'alterado' } });
  assert.equal((await remove(x.id, y.id)).status, 409);
  rows = await list();
  assert.equal(rows.length, 3);
  assert.equal((await remove(x.id, y.id)).status, 204);
  assert.deepEqual(
    (await list()).map((r) => r.id),
    [z.id],
  );
  assert.equal(await count(), 5);
});
