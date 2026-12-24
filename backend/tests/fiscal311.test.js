const { test } = require('node:test');
const assert = require('node:assert/strict');
const { randomUUID } = require('node:crypto');
const { once } = require('node:events');
const express = require('express');
test(
  'Modelos fiscais - parametrização, cópia e retirada em três contas',
  { skip: !process.env.RESOURCES_QA },
  async (t) => {
    const url = new URL(process.env.DATABASE_URL);
    assert.equal(url.host, '127.0.0.1:55431');
    assert.equal(url.pathname, '/console390_test');
    const db = require('../src/lib/prisma');
    const accounts = [0, 1, 2].map((i) => ({
      id: randomUUID(),
      name: 'Exemplo ' + i,
      email: randomUUID() + '@example.invalid',
      password: '!',
      role: i ? 'user' : 'admin',
    }));
    await db.user.createMany({ data: accounts });
    const api = await Promise.all(
      accounts.map(async (user) => {
        // Unit boundary after authentication, one immutable principal per test server.
        const app = express()
          .use(express.json())
          .use((req, res, next) => {
            req.userId = user.id;
            req.userRole = user.role;
            next();
          });
        app.use('/resources', require('../src/routers/resources'));
        app.use('/fiscal', require('../src/routers/fiscal'));
        const server = app.listen(0, '127.0.0.1');
        await once(server, 'listening');
        t.after(() => server.close());
        return (body, route = '/fiscal/models') =>
          fetch(
            'http://127.0.0.1:' + server.address().port + route,
            body
              ? {
                  method: 'POST',
                  headers: { 'Content-Type': 'application/json' },
                  body: JSON.stringify(body),
                }
              : {},
          );
      }),
    );
    const [owner, recipient, unrelated] = api;
    const config = {
      name: 'Filtro de teste',
      scope: 'note',
      grouped: false,
      groups: [],
      columns: ['numero'],
      statuses: ['AUTORIZADA'],
      metrics: [],
      logic: 'AND',
      filters: [{ key: 'numero', op: 'eq', parameter: true, value: '9876' }],
    };
    const publication = { config, publish: true, reviewed: true, audience: [accounts[1].id] };
    assert.equal((await recipient(publication)).status, 403);
    assert.equal((await owner({ ...publication, reviewed: false })).status, 403);
    const result = await owner(publication);
    assert.equal(result.status, 201);
    const { id } = await result.json();
    const list = async (call) => (await (await call()).json()).items;
    const shared = await list(recipient);
    assert.equal(shared.length, 1);
    assert.equal(shared[0].config.filters[0].value, '');
    assert.equal((await list(unrelated)).length, 0);
    assert.equal((await unrelated({ packageId: id }, '/resources/copyFiscal')).status, 409);
    assert.equal((await recipient({ packageId: id }, '/resources/copyFiscal')).status, 200);
    assert.equal((await owner({ id, publication: true }, '/resources/withdraw')).status, 200);
    const copies = await list(recipient);
    assert.equal(copies.length, 1);
    assert.ok(copies[0].mine && !copies[0].shared);
    assert.equal((await recipient({ packageId: id }, '/resources/copyFiscal')).status, 409);
  },
);
