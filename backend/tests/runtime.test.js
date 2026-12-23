const test = require('node:test');
const assert = require('node:assert/strict');
const { randomUUID } = require('node:crypto');
const express = require('express');
const { monitorEventLoopDelay } = require('node:perf_hooks');
const address = new URL(process.env.DATABASE_URL);
assert.equal(address.host, '127.0.0.1:5432');
assert.equal(address.pathname, '/deskhub_test');
address.searchParams.set('connection_limit', '8');
process.env.DATABASE_URL = address.href;
process.env.JWT_SECRET = randomUUID();
const durations = [];
const { PrismaClient } = require('@prisma/client');
const db = new PrismaClient({ log: [{ level: 'query', emit: 'event' }] });
db.$on('query', (e) => durations.push(e.duration));
require.cache[require.resolve('../src/lib/prisma')] = { exports: db, loaded: true };
const { issue } = require('../src/lib/sessions');
const { headers } = require('./browserSession');
test('Isolamento, revisão, saturação, duplicidade, orçamento e liberação', async (t) => {
  const userId = randomUUID(),
    other = randomUUID();
  const app = express().use(express.json()).use('/api', require('../src/routers/routes'));
  const server = app.listen(0, '127.0.0.1');
  await require('node:events').once(server, 'listening');
  const base = 'http://127.0.0.1:' + server.address().port + '/api/';
  const loop = monitorEventLoopDelay({ resolution: 10 });
  loop.enable();
  t.after(async () => {
    loop.disable();
    server.close();
    const where = { userId: { in: [userId, other] } };
    await db.message.deleteMany({ where });
    await db.attendance.deleteMany({ where });
    await db.user.deleteMany({ where: { id: where.userId } });
    await db.$disconnect();
  });
  for (const id of [userId, other])
    await db.user.create({
      data: { id, email: id + '@example.invalid', name: 'QA', password: '!' },
    });
  const auth = await issue(userId, null, 'test'),
    second = await issue(userId, null, 'test');
  const send = async (action, body, token = auth, path = 'studio/runtime/') => {
    const res = await fetch(base + path + action, {
      method: body ? 'POST' : 'GET',
      headers: { ...headers(token), 'X-DeskHub-Runtime':'2', 'Content-Type': 'application/json' },
      body: body && JSON.stringify({eventId:randomUUID(), ...body}),
    });
    return { status: res.status, ...(await res.json()) };
  };
  const msg = { userId, topic: 'QA', title: 'QA', content: 'A' };
  await db.message.createMany({
    data: [
      ...Array.from({ length: 3000 }, (_, i) => ({ ...msg, command: 'item' + i })),
      { ...msg, command: 'Água' },
      { ...msg, command: 'agua' },
      { ...msg, userId: other, command: 'item0' },
    ],
  });
  const row = await db.attendance.create({ data: { userId, type: 'phone' } });
  const foreign = await db.attendance.create({ data: { userId: other, type: 'phone' } });
  const start = (id = randomUUID(), token) =>
    send('start', { id, key: '', type: 'phone', draft: true, trigger: 'manual' }, token);
  assert.equal((await start(foreign.id)).status, 409);
  const id = row.id;
  durations.length = 0;
  const initial = await start(id);
  assert.equal(initial.status, 200);
  assert.deepEqual(initial.lib.hub, []);
  console.log({sqlStartIncludingControl:durations.length, bytesStart:Buffer.byteLength(JSON.stringify(initial))});
  const ctx = { id, token: initial.token };
  assert.equal((await send('verify', ctx, second)).status, 409);
  assert.equal((await start(id, second)).status, 429);
  const ids = [randomUUID(), randomUUID()];
  const more = await Promise.all(ids.map((i) => start(i)));
  assert.equal((await start()).status, 429);
  const lookup = (command) => send('lookup', { ...ctx, command, kind: 'Mensagem' });
  assert.equal((await lookup('agua')).hub.length, 2);
  const countBefore = durations.length;
  const lookupStart = performance.now();
  const hubResult = await lookup('item0');
  assert.equal(hubResult.hub.length,1);
  const {title,topic,text}=hubResult.hub[0];
  assert.deepEqual([title,topic,text],['QA','QA','A']);
  console.log({lookupSQL:durations.length-countBefore,lookupMs:performance.now()-lookupStart,lookupBytes:Buffer.byteLength(JSON.stringify(hubResult))});
  assert.equal((await lookup('item')).hub.length, 0);
  await db.attendance.update({ where: { id }, data: { clientName: 'Outra edição' } });
  assert.equal((await send('verify', ctx)).code, 'stale');
  const latest = await start(id, second);
  assert.equal(latest.status, 200);
  assert.equal((await send('verify', ctx)).status, 409);
  await send('release', { id, token: latest.token, state: 'completed' }, second);
  for (let i = 0; i < 2; i++)
    await send('release', { id: ids[i], token: more[i].token, state: 'cancelled' });
  const editorId = randomUUID();
  const owned = await send('start', { id, key: '', type: 'phone', editorId, trigger: 'manual' });
  const autosave = async (editor) =>
    fetch(base + 'attendances/' + id, {
      method: 'PUT',
      headers: { ...headers(auth), 'Content-Type': 'application/json', 'X-DeskHub-Editor': editor },
      body: JSON.stringify({
        base: { ...row, clientName: 'Outra edição' },
        clientName: 'Outra edição',
      }),
    });
  assert.equal((await autosave(editorId)).status, 200);
  assert.equal((await send('verify', { id, token: owned.token })).status, 200);
  assert.equal((await autosave(randomUUID())).status, 200);
  assert.equal((await send('verify', { id, token: owned.token })).code, 'stale');
  const again = await start(id);
  let result;
  for (let i = 0; i < 21; i++) {
    result = await send('lookup', { id, token: again.token, command: 'item1', kind: 'Mensagem' });
    if (result.status !== 200) break;
  }
  assert.equal(result.code, 'limit');
  // Hold a test-only lock on Studio while four read slots fill. The pool must still serve writes.
  await Promise.all(Array.from({ length: 8 }, () => db.$queryRaw`SELECT 1 FROM pg_sleep(0.07)`));
  const locked = await db.$transaction(async (tx) => {
    await tx.$executeRaw`LOCK TABLE "AutomationStudio" IN ACCESS EXCLUSIVE MODE`;
    const reqs = Array.from({ length: 8 }, () =>
      send('load', { id, key: '', type: 'phone', trigger: 'load' }),
    );
    let active = 0;
    for (let i = 0; i < 15 && active < 4; i++) {
      await new Promise((r) => setTimeout(r, 20));
      await tx.$executeRaw`SELECT pg_stat_clear_snapshot()`;
      const [stat] =
        await tx.$queryRaw`SELECT count(*)::int AS active FROM pg_stat_activity WHERE datname=current_database() AND wait_event_type='Lock' AND pid<>pg_backend_pid()`;
      active = stat.active;
    }
    const beforeSave = performance.now();
    const detail = await fetch(base + 'attendances/' + id, { headers: headers(auth) });
    assert.equal(detail.status, 200);
    const save = await fetch(base + 'attendances/' + id, {
      method: 'PUT',
      headers: { ...headers(auth), 'Content-Type': 'application/json' },
      body: JSON.stringify({ descricao: 'Atualização isolada' }),
    });
    assert.equal(save.status, 200);
    const finish = await fetch(base + 'attendances/' + id + '/finalize', {
      method: 'PUT',
      headers: { ...headers(auth), 'Content-Type': 'application/json' },
      body: JSON.stringify({ tratativa: 'OK' }),
    });
    assert.equal(finish.status, 200);
    console.log({
      waiting: active,
      authenticatedReadSaveFinalizeMs: performance.now() - beforeSave,
    });
    assert.ok(active > 0 && active <= 4);
    return { reqs };
  });
  const codes = (await Promise.all(locked.reqs)).map((r) => r.status);
  assert.ok(codes.includes(429));
  assert.equal((await start(id)).status, 409);
  await db.$transaction(async (tx) => {
    await tx.$executeRaw`LOCK TABLE "AutomationStudio" IN ACCESS EXCLUSIVE MODE`;
    const started = performance.now();
    const blocked = await start();
    assert.equal(blocked.code, 'timeout');
    console.log({ lockTimeoutMs: performance.now() - started });
  });
  if (process.env.QA_EXPIRY === '1') {
    const draft = randomUUID(),
      old = await start(draft);
    assert.equal(old.status, 200);
    await new Promise((resolve) => setTimeout(resolve, 30500));
    const replacement = await start(draft, second);
    assert.equal(replacement.status, 200);
    assert.equal((await send('verify', { id: draft, token: old.token })).status, 409);
    await send('release', { id: draft, token: replacement.token, state: 'cancelled' }, second);
    console.log('expiry and cross-session takeover verified');
  }
  const control = async (enabled, generation) => fetch(base+'studio/runtime/control', {
    method:'PUT', headers:{...headers(auth),'Content-Type':'application/json'},
    body:JSON.stringify({enabled,generation})
  });
  const before = await send('metrics');
  assert.equal((await control(false,before.generation)).status,403);
  await db.user.update({where:{id:userId},data:{role:'admin'}});
  const event = {id:randomUUID(),draft:true,type:'phone',key:'',trigger:'manual',eventId:randomUUID()};
  const lease = await send('start',event);
  assert.equal(lease.status,200);
  const paused = await control(false,before.generation);
  assert.equal(paused.status,200);
  assert.equal((await start()).code,'paused');
  assert.equal((await control(true,before.generation)).status,409);
  assert.equal((await control(true,(await paused.json()).generation)).status,200);
  assert.equal((await send('verify',{id:event.id,token:lease.token})).status,409);
  assert.equal((await send('start',event)).code,'duplicate');
  const repeat = randomUUID();
  for (let i=0;i<24;i++) {
    const request = await start(repeat);
    assert.equal(request.status,200);
    const entry = {id:repeat,token:request.token};
    if (!i) {
      assert.equal((await send('verify',{...entry,commit:true})).status,200);
      assert.equal((await send('verify',{...entry,commit:true})).status,409);
    }
    await send('release',entry);
  }
  assert.equal((await start(repeat)).code,'frequency');
  const metrics = await send('metrics');
  assert.equal(metrics.running, 0);
  assert.ok(metrics.rows.length >= 5);
  assert.ok(metrics.peak <= 4);
  assert.ok(metrics.rows.every((r) => r.queries <= 20));
  durations.sort((a, b) => a - b);
  console.log({
    statementsIncludingControlAndQA: durations.length,
    p50: durations[Math.floor(durations.length / 2)],
    p95: durations[Math.ceil(durations.length * 0.95) - 1],
    max: durations.at(-1),
  });
  console.log({
    peak: metrics.peak,
    eventLoopMaxMs: loop.max / 1e6,
    queries: metrics.rows.map((x) => x.queries),
    dbMs: metrics.rows.map((x) => x.sqlMs),
  });
});
