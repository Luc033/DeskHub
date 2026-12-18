const test = require('node:test'),
  assert = require('node:assert/strict');
const { request, clean, retryAfter } = require('../src/services/BrasilApiService');
const { valid } = require('../src/lib/cnpj/validate');
const cnpj = '04252011000110';
test('identificador, privacidade e limites de resposta', async () => {
  assert.ok(valid(cnpj));
  assert.ok(valid('12.ABC.345/01DE-35'));
  assert.ok(!valid('https://example.org'));
  const raw = {
    cnpj,
    capital_social: 0,
    opcao_pelo_mei: false,
    qsa: [{ cpf: '12345678900', token: 'a', cpf_representante: '***123***' }],
  };
  const data = clean(raw, cnpj);
  const partial = await request(cnpj, async (url, options) => {
    assert.equal(url, 'https://brasilapi.com.br/api/cnpj/v1/' + cnpj);
    assert.equal(options.redirect, 'error');
    return Response.json({ cnpj, porte: 'Exemplo' });
  });
  assert.equal(partial.status, 200);
  assert.equal(partial.payload.razao_social, undefined);
  assert.equal((await request(cnpj, async () => new Response('<html>'))).status, 503);

  assert.equal(data.capital_social, 0);
  assert.equal(data.opcao_pelo_mei, false);
  assert.equal(data.qsa[0].token, undefined);
  assert.equal(data.qsa[0].cpf_representante, '***123***');
  assert.ok(!JSON.stringify(data).includes('12345678900'));
  for (const body of [
    'x',
    '{}',
    '{"cnpj":"000","porte":"x"}',
    'x'.repeat(524289),
    JSON.stringify({ cnpj }),
  ]) {
    const res = await request(
      cnpj,
      async () => new Response(body, { headers: { 'content-type': 'application/json' } }),
    );
    assert.equal(res.status, 503);
  }
  for (const code of [400, 403, 404, 429, 500, 503]) {
    const res = await request(cnpj, async () => new Response('<html>', { status: code }));
    assert.equal(res.status, code >= 500 ? 503 : code);
  }
  assert.equal(
    (
      await request(cnpj, async () => {
        throw Error();
      })
    ).status,
    503,
  );
  assert.equal(
    (
      await request(cnpj, async () => {
        throw new DOMException('', 'TimeoutError');
      })
    ).status,
    504,
  );
  assert.equal(retryAfter('10', 100), 10100);
  assert.equal(retryAfter('garbage', 100), 0);
  assert.equal(retryAfter(new Date(30000).toUTCString(), 0), 30000);
});
const { nextSlot, service, protection, prune } = require('../src/services/CnpjCacheService');
const { config } = require('../src/services/BrasilApiService');
const { randomUUID } = require('node:crypto');
test('janelas, lease, breaker e Retry-After', () => {
  const now = 1e9,
    g = {
      attempts: Array.from({ length: 200 }, (_, i) => now - 600000 + i * 3000),
      level: 0,
      failures: 0,
    };
  assert.equal(nextSlot(g, now, config).next, now - 600000 + 86400000);
  g.attempts = g.attempts.slice(-10);
  assert.equal(nextSlot(g, now, config).next, now + 30000);
  assert.ok(nextSlot(g, now + 30000, config).next <= now + 30000);
  const locked = { ...g, leaseUntil: new Date(now + 61000) };
  assert.equal(nextSlot(locked, now, config).next, now + 61000);
  assert.ok(nextSlot(locked, now + 61001, config).next <= now + 61001);
  for (let i = 0; i < 3; i++) Object.assign(g, protection(g, { status: 503 }, now, 0));
  assert.equal(+g.pausedUntil, now + 60000);
  assert.equal(+protection(g, { status: 429, after: '240' }, now, 0).pausedUntil, now + 240000);
  assert.equal(protection(g, { status: 200 }, now, 0).level, 0);
});
test('HTTP autenticado, cache compartilhado e snapshots históricos', async (t) => {
  const dbUrl = new URL(process.env.DATABASE_URL);
  assert.equal(dbUrl.hostname, '127.0.0.1');
  assert.equal(dbUrl.pathname, '/deskhub_test');
  process.env.JWT_SECRET = randomUUID();
  process.env.REFRESH_SECRET = randomUUID();
  const db = require('../src/lib/prisma');
  const a = randomUUID(),
    b = randomUUID();
  await db.user.createMany({
    data: [a, b].map((id) => ({ id, email: id + '@example.invalid', name: 'Simulado', password: '!' })),
  });
  const express = require('express'),
    app = express();
  app.use(express.json(), require('../src/routers/routes'));
  const server = app.listen(0, '127.0.0.1');
  await require('events').once(server, 'listening');
  const base = 'http://127.0.0.1:' + server.address().port;
  const api = (id, url, body, method = body ? 'POST' : 'GET') =>
    fetch(base + url, {
      method,
      headers: {
        'Content-Type': 'application/json',
        Authorization:
          'Bearer ' + require('jsonwebtoken').sign({ id, role: 'admin' }, process.env.JWT_SECRET),
      },
      body: JSON.stringify(body),
    });
  t.after(async () => {
    server.close();
    await db.attendance.deleteMany({ where: { userId: { in: [a, b] } } });
    await db.user.deleteMany({ where: { id: { in: [a, b] } } });
    await db.$disconnect();
  });
  const old = await db.cnpjGovernor.findUnique({ where: { id: 1 } });
  let now = Math.max(Date.now(), ...old.attempts) + 86400001,
    n = 0,
    status = 200;
  const options = {
    clock: () => now,
    random: () => 0,
    provider: async (cnpj) => {
      n++;
      await new Promise((r) => setTimeout(r, 30));
      return { status, payload: { cnpj, razao_social: 'Nome sintético', qsa: [{ nome: 'Fictício' }] } };
    },
  };
  const one = service(options),
    two = service(options);
  const [first, dup, other] = await Promise.all([one(a, cnpj), one(a, cnpj), two(a, cnpj)]);
  assert.equal(n, 1);
  assert.deepEqual(first, dup);
  assert.ok([200, 429].includes(other.status));
  const hit = await two(a, cnpj);
  assert.equal(hit.source, 'cache');
  assert.equal(n, 1);
  const snap = hit.snapshotId;
  assert.equal((await two(b, cnpj)).status, 429);
  const url = '/cnpj/snapshots/' + snap;
  assert.equal((await api(b, url)).status, 404);
  assert.equal((await api(a, url)).headers.get('cache-control'), 'no-store');
  assert.equal((await api(a, '/cnpj/lookup', { cnpj, url: 'evil' })).status, 400);
  const form = { type: 'phone', cnpjSnapshotId: snap, cnpj, companyName: 'falso', tratativa: '**Olá**' };
  assert.equal((await api(b, '/attendances', form)).status, 400);
  assert.equal((await api(a, '/attendances', { ...form, cnpj: '12.ABC.345/01DE-35' })).status, 400);
  const row = await (await api(a, '/attendances', form)).json();
  assert.equal(row.companyName, 'Nome sintético');
  assert.ok(!(await (await api(a, '/attendances')).text()).includes('qsa'));
  assert.equal(
    (await (await api(a, '/attendances/' + row.id, { notes: 'ok' }, 'PUT')).json()).cnpjSnapshotId,
    snap,
  );
  const samples = async (label, fn) => {
    const results = [];
    for (let i = 0; i < 30; i++) {
      const start = performance.now();
      await fn();
      results.push(performance.now() - start);
    }
    results.sort((a, b) => a - b);
    console.log(label, 'ms p50/p95', results[14].toFixed(2), results[28].toFixed(2));
  };
  await samples('cache', () => two(a, cnpj));
  await samples('detalhe HTTP', async () => (await api(a, url)).json());
  await samples('lista HTTP', async () => (await api(a, '/attendances')).json());
  const [indexed] = await db.$queryRaw`SELECT company FROM dh_search WHERE id=${row.id}`;
  assert.match(indexed.company, /nome sintetico/i);
  const stale = { ...row, cnpjSnapshotId: null, notes: 'ok' };
  const invalid = await api(
    a,
    '/attendances/' + row.id,
    { ...stale, base: stale, notes: 'conflito' },
    'PUT',
  );
  assert.equal(invalid.status, 409);
  const legacy = await db.attendance.create({
    data: {
      type: 'phone',
      userId: a,
      cnpj,
      status: 'finalized',
      companyName: 'Antiga',
      tratativa: '  **texto** ',
    },
  });
  for (let i = 0; i < 2; i++)
    assert.equal(
      (await api(a, '/attendances/' + legacy.id + '/complement', { snapshotId: snap })).status,
      200,
    );
  const saved = await db.attendance.findUnique({ where: { id: legacy.id } });
  assert.equal(saved.companyName, 'Antiga');
  assert.equal(saved.tratativa, legacy.tratativa);
  assert.equal(+saved.openedAt, +legacy.openedAt);
  assert.equal(
    (await (await api(a, '/attendances/' + row.id, { cnpj: '12' }, 'PUT')).json()).cnpjSnapshotId,
    null,
  );
  now += 4000;
  status = 404;
  assert.equal((await one(b, cnpj)).status, 404);
  await two(b, cnpj);
  assert.equal(n, 2);
  now += 600001;
  status = 429;
  assert.equal((await one(b, cnpj)).status, 429);
  assert.equal((await one(a, cnpj)).source, 'cache');
  assert.equal((await two(b, cnpj)).code, 'PAUSED');
  now += 60001;
  status = 200;
  assert.equal((await two(b, cnpj)).status, 200);
  now += config.ttl + 1;
  assert.notEqual((await one(a, cnpj)).snapshotId, snap);
  await assert.rejects(db.cnpjSnapshot.update({ where: { id: snap }, data: { payload: {} } }));
  await prune(db, now + config.ttl * 3, a);
  assert.equal((await api(a, url)).status, 200);
  assert.equal(await db.cnpjSnapshot.count({ where: { userId: a } }), 1);
});
