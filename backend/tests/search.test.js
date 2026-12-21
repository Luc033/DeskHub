const test = require('node:test');
const assert = require('node:assert/strict');
const { randomUUID } = require('node:crypto');
const express = require('express');
const db = new URL(process.env.DATABASE_URL);
assert.equal(db.hostname, '127.0.0.1');
assert.equal(db.pathname, '/deskhub_test');
process.env.JWT_SECRET = randomUUID();
process.env.REFRESH_SECRET = randomUUID();
const p = require('../src/lib/prisma');
const routes = require('../src/routers/routes');
test('Deep Search • contrato HTTP, autorização, filtros, ranking e ciclo de vida', async (t) => {
  const app = express().use(express.json()).use('/api', routes);
  const server = app.listen(0, '127.0.0.1');
  await require('node:events').once(server, 'listening');
  const url = 'http://127.0.0.1:' + server.address().port + '/api/attendances';
  const [user, other] = [randomUUID(), randomUUID()];
  const ids = [user, other];
  t.after(async () => {
    server.close();
    await p.attendance.deleteMany({ where: { userId: { in: ids } } });
    await p.user.deleteMany({ where: { id: { in: ids } } });
    await p.$disconnect();
  });
  await p.user.createMany({
    data: ids.map((id) => ({
      id,
      email: id + '@example.invalid',
      name: 'Teste',
      role: id === other ? 'admin' : 'user',
      password: 'invalid',
    })),
  });
  const tokens = await require("./sessions")(ids);
  const headers = (id) => ({
    'Content-Type': 'application/json',
    ...require('./browserSession').headers(tokens.get(id)),
  });
  const request = (body, id = user) =>
    fetch(url + '/search', { method: 'POST', headers: headers(id), body: JSON.stringify(body) });
  const run = async (query, filters = {}, extra = {}) => {
    const res = await request({ query, filters, ...extra });
    assert.equal(res.status, 200, query + JSON.stringify(filters));
    assert.equal(res.headers.get('cache-control'), 'no-store');
    return res.json();
  };
  const create = (data) =>
    p.attendance.create({
      data: { userId: user, type: 'phone', openedAt: new Date('2025-01-01T02:59Z'), ...data },
    });
  const a = await create({
    descricao: 'Rejeição 225',
    cnpj: '01.ABC.345/01DE-35',
    ticket: '#0012',
    companyName: 'Comércio Açúcar LTDA',
    category: 'Legado',
    tratativa: '<img> 🌐 ' + 'teste '.repeat(3000) + 'certificado digital ICMS-ST NF-e',
    notes: 'sigiloso',
  });
  const b = await create({
    type: 'ticket',
    descricao: 'rejeição 2250',
    ticket: 'Z-0012',
    cnpj: '01ABC34501DE36',
    companyName: 'Comércio Açúcar ME',
    tratativa: 'diferencial de alíquota devolução',
    status: 'finalized',
    closedAt: new Date('2026-01-01T03:00Z'),
  });
  const c = await create({
    tratativa: 'Rejeição 225 cClassTrib IBS',
    companyName: '-',
    cnpj: '012',
    ticket: '#',
    openedAt: new Date('2017-01-01'),
  });
  const foreign = await create({ userId: other, tratativa: 'rejeição 225', category: 'alheia' });
  const detailNumber = async row => {
    const response=await fetch(url+'/'+row.id,{headers:headers(user)});
    assert.equal(response.status,200);
    return (await response.json()).dailyNumber;
  };
  assert.equal(await detailNumber(a),1);
  assert.equal(await detailNumber(b),1);
  const check = async (q, want, f = {}) => {
    const result = await run(q, f);
    assert.deepEqual(
      result.items.map((r) => r.id).sort(),
      want.map((r) => r.id).sort(),
      q + JSON.stringify(f),
    );
    return result.items;
  };
  const matches = await check('rejeicao 225', [a, c]);
  assert.equal(matches[0].id, a.id);
  assert.equal(matches[0].match.parts[1].text, 'Rejeição 225');
  assert.ok(!JSON.stringify(matches).includes('sigiloso'));
  assert.equal((await check('certifcado digital', [a]))[0].approximate, true);
  await check('acucar', [a, b]);
  await check('acucar', [a], { company: 'comercio acucar ltda', companyMatch: 'exact' });
  await check('01ABC34501DE35', [a]);
  await check('01.ABC.345/01DE-35', [a]);
  await check('cnpj:012', [c], { fields: [] });
  await check('', [a, b], { cnpj: '01abc345', cnpjMatch: 'partial' });
  await check('', [a], {
    cnpj: '01ABC34501DE35',
    company: 'açúcar',
    type: 'phone',
    categories: ['Legado', 'Fiscal'],
    description: '225 rejeição',
    descriptionMatch: 'all',
    fields: [],
  });
  await check('ticket:0012', [a]);
  await check('ticket:#0012', [a]);
  await check('#0012', [a]);
  await check('', [b], { ticket: 'Z-', ticketMatch: 'partial' });
  await check('atendimento:' + a.number, [a]);
  await check('empresa:"Comércio Açúcar"', [a, b], { fields: [] });
  await check('descricao:"rejeição 225"', [a]);
  await check('tratativa:"rejeição 225"', [c]);
  await check('sigiloso', []);
  await check('anotacoes:sigiloso', [a], { fields: [] });
  await check('sigiloso', [a], { fields: ['notes'] });
  await check('difal', [b]);
  await check('difal', [], { mode: 'exact' });
  await check('nfe', [a]);
  await check('cClassTrib', [c]);
  await check('digital rejeicao', [a], { mode: 'all' });
  await check('digital rejeicao', [], { mode: 'exact' });
  await check('digital devolucao', [a, b], { mode: 'any' });
  await check('digital OR devolucao -devolucao', [a]);
  await check('digital OR devolucao', [b], { required: ['aliquota'] });
  await check('', [a, b], { period: 'custom', from: '2024-12-31', to: '2024-12-31' });
  await check('', [b], { period: 'custom', from: '2026-01-01', reference: 'closedAt' });
  await check('', [a, b, c], { reference: 'closedAt' });
  await check("x' UNION SELECT", [], { mode: 'exact' });
  await check('%', []);
  await check('Razão Social Indisponível', []);
  assert.equal((await check('<img>', [a]))[0].match.parts[1].text, '<img>');
  for (const query of [
    '#',
    '"incompleta',
    'abc:xyz',
    'cnpj:',
    'ticket:#',
    'OR x',
    'x OR',
    'x'.repeat(301),
  ])
    assert.equal((await request({ query })).status, 400, query);
  for (const body of [
    { query: 'abc', filters: { fields: [] } },
    { filters: { required: ['a'], fields: [] } },
    { filters: { sort: 'random' } },
    { filters: { period: 'custom', to: '2026-02-29' } },
    { pageSize: 1000 },
    { userId: other },
  ])
    assert.equal((await request(body)).status, 400);
  const first = await run('', {}, { pageSize: 1 });
  const second = await run('', {}, { pageSize: 1, cursor: first.nextCursor });
  assert.equal(first.total, 3);
  assert.notEqual(first.items[0].id, second.items[0].id);
  assert.equal((await request({ pageSize: 1, cursor: first.nextCursor }, other)).status, 400);
  assert.equal((await request({ query: 'x', pageSize: 1, cursor: first.nextCursor })).status, 400);
  assert.equal((await (await request({ query: 'rejeicao 225' }, other)).json()).total, 1);
  assert.equal((await fetch(url + '/' + a.id, { headers: headers(other) })).status, 404);
  assert.equal(
    (await fetch(url + '/' + foreign.id, { headers: headers(user), method: 'DELETE' })).status,
    404,
  );
  assert.equal(
    (await fetch(url + '/categories', { headers: headers(user) }).then((r) => r.json())).includes(
      'alheia',
    ),
    false,
  );
  await p.attendance.update({
    where: { id: c.id },
    data: { tratativa: 'alterada', status: 'finalized' },
  });
  await check('alterada', [c], { status: 'finalized' });
  await check('tratativa:"rejeição 225"', []);
  assert.equal(
    (await fetch(url + '/' + c.id, { method: 'DELETE', headers: headers(user) })).status,
    204,
  );
  await check('alterada', []);
  await p.attendance.update({ where: { id: a.id }, data: { tratativa: 'DIFAL NFSe NFCe ICMS ST' } });
  for (const word of ['diferencial de alíquota', 'nfs-e', 'nfc-e', 'icms-st'])
    await check(word, word.startsWith('diferencial') ? [a, b] : [a]);
  const daily = await fetch(url + '?day=2024-12-31', { headers: headers(user) }).then((r) => r.json());
  assert.deepEqual(daily.map((x) => x.id).sort(), [a.id, b.id].sort());
  const batch = await fetch(url + '/batch', {
    method: 'DELETE',
    headers: headers(user),
    body: JSON.stringify({ ids: [a.id, b.id], revisions: [daily.find(r=>r.id===a.id).revision,'0'] }),
  });
  assert.equal(batch.status, 409);
  assert.equal(
    (
      await fetch(url + '/batch', {
        method: 'DELETE',
        headers: headers(user),
        body: JSON.stringify({ ids: [a.id], revisions: [daily.find(r=>r.id===a.id).revision] }),
      })
    ).status,
    204,
  );
  await check('rejeicao', [b]);
  // 02:59 UTC still belongs to the previous day in São Paulo.
  const firstCall = await create({ openedAt: new Date('2025-01-01T02:58Z') });
  const middle = await create({});
  const last = await create({ category: 'Especial', ticket: '#0042' });
  const nextDay = await create({ openedAt: new Date('2025-01-01T03:00Z') });
  const numbers = (rows) => rows.map((r) => [r.id, r.dailyNumber]);
  const list = async (day) => fetch(url + '?day=' + day, { headers: headers(user) }).then(r => r.json());
  assert.deepEqual(numbers(await list('2024-12-31')), [
    [last.id, 3], [middle.id, 2], [b.id, 1], [firstCall.id, 1],
  ]);
  assert.deepEqual(numbers(await list('2025-01-01')), [[nextDay.id, 1]]);
  await check('diario:1', [firstCall, b, nextDay]);
  await check('diário:1', [b], { type: 'ticket', reference: 'closedAt', period: 'custom', from: '2026-01-01' });
  await check('interno:' + last.number + ' ticket:0042', [last], { dailyNumber: '3', categories: ['Especial'] });
  await check('-diario:1', [middle, last]);
  for (const sort of ['old', 'recent', 'relevance']) {
    const filters = { type: 'phone', sort, period: 'custom', from: '2024-12-31', to: '2024-12-31' };
    const expected = [[firstCall.id, 1], [middle.id, 2], [last.id, 3]];
    if (sort !== 'old') expected.reverse();
    let cursor = null;
    for (const pair of expected) {
      const page = await run('', filters, { pageSize: 1, cursor });
      assert.equal(page.total, 3);
      assert.deepEqual(numbers(page.items), [pair]);
      cursor = page.nextCursor;
    }
    assert.equal(cursor, null);
  }
  assert.equal((await request({ query: 'diario:0' })).status, 400);
  assert.equal((await request({ filters: { dailyNumber: '-2' } })).status, 400);
  assert.equal((await fetch(url + '/' + middle.id, { method: 'DELETE', headers: headers(user) })).status, 204);
  const [remaining] = await check('diario:2', [last]);
  assert.equal(remaining.number, last.number);
  assert.deepEqual(numbers(await list('2024-12-31')), [[last.id, 2], [b.id, 1], [firstCall.id, 1]]);
});
