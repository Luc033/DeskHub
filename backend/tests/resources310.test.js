const { test } = require('node:test');
const assert = require('node:assert/strict');
const { randomUUID } = require('node:crypto');
const { manifest, verify, plan } = require('../src/resources/transfer');
const { write, read } = require('../src/resources/formats');
const sample = {
  id: 'one',
  kind: 'message',
  dependencies: [],
  data: { title: 'Aviso', command: 'abc', topic: 'São Paulo', content: '=1+1\nOlá 👋' },
};
const info = { name: 'Teste', description: '', version: '1.0' };
const file = manifest([sample], ['one'], info);
for (const format of ['txt', 'md', 'html', 'csv', 'xlsx', 'json', 'zip', 'pdf', 'docx'])
  test('Exportação ' + format, async () => {
    const bytes = await write(format, file);
    assert.ok(bytes.length > 10);
    if (['csv', 'xlsx', 'json', 'zip'].includes(format)) {
      const parsed = read(format, bytes);
      assert.deepEqual(verify(parsed)[0].data, sample.data);
      assert.equal(parsed.items[0].id, read(format, bytes).items[0].id);
    }
  });
test('ZIP preserva mensagens altamente repetitivas', async () => {
  const data = { ...sample.data, content: 'a'.repeat(99999) };
  const archive = await write('zip', manifest([{ ...sample, data }], ['one'], info));
  assert.deepEqual(verify(read('zip', archive))[0].data, data);
});
test('Validação identifica incompatibilidades e duplicações sem devolver conteúdo', () => {
  const { digest } = require('../src/resources/transfer');
  const body = {
    ...file,
    items: [...file.items, ...file.items, { id: 'bad', kind: 'unknown', data: {} }],
  };
  delete body.integrity;
  assert.throws(
    () => verify({ ...body, integrity: digest(body) }),
    (error) => error.issues.incompatible === 1 && error.issues.duplicates === 1,
  );
});
test('Rejeita arquivo alterado e vínculo ausente', () => {
  assert.throws(() => verify({ ...file, name: 'alterado' }));
  assert.throws(() => manifest([{ ...sample, dependencies: ['missing'] }], ['one'], info));
  const large = Buffer.alloc(2800001, 32);
  large.write(JSON.stringify(file));
  assert.throws(() => read('json', large));
  assert.throws(() => read('csv', Buffer.from('id,secret\n1,2')));
});
test(
  'Transferência entre contas e revalidação concorrente',
  { skip: !process.env.RESOURCES_QA },
  async () => {
    const url = new URL(process.env.DATABASE_URL);
    assert.equal(url.host, '127.0.0.1:55431');
    assert.equal(url.pathname, '/console390_test');
    const db = require('../src/lib/prisma');
    const userId = randomUUID();
    await db.user.create({
      data: { id: userId, email: userId + '@example.invalid', name: 'Demo', password: '!' },
    });
    // The application loads its routes at startup, before opening the transaction.
    require('../src/routers/studio');
    const run = (...args) => db.$transaction((tx) => plan(tx, userId, file, ...args));
    const initial = await run();
    assert.equal(await db.message.count({ where: { userId } }), 0);
    await run({}, true, initial.token);
    assert.equal(await db.automationStudio.count({ where: { userId } }), 0);
    await assert.rejects(run({}, true, initial.token));
    const second = await run();
    assert.equal(second.results[0].op, 'ignore');
    assert.equal(await db.message.count({ where: { userId } }), 1);
    await db.$disconnect();
  },
);

test(
  'Publicação restrita, importação independente e retirada',
  { skip: !process.env.RESOURCES_QA },
  async (t) => {
    const u = new URL(process.env.DATABASE_URL);
    assert.equal(u.host, '127.0.0.1:55431');
    assert.equal(u.pathname, '/console390_test');
    const db = require('../src/lib/prisma');
    const express = require('express');
    const [a, b, c] = Array.from({ length: 3 }, () => randomUUID());
    await db.user.createMany({
      data: [a, b, c].map((id) => ({
        id,
        name: 'Teste',
        email: id + '@example.invalid',
        password: '!',
      })),
    });
    const message = await db.message.create({ data: { userId: a, ...sample.data } });
    const app = express().use(express.json());
    app.use((req, res, next) => {
      req.userId = req.get('test-actor');
      req.userRole = req.userId === a ? 'admin' : 'user';
      next();
    });
    app.use(require('../src/routers/resources'));
    const server = app.listen(0, '127.0.0.1');
    await require('node:events').once(server, 'listening');
    t.after(async () => {
      server.close();
      await db.$disconnect();
    });
    async function send(user, path, data) {
      const r = await fetch('http://127.0.0.1:' + server.address().port + '/' + path, {
        method: data ? 'POST' : 'GET',
        headers: { 'test-actor': user, 'content-type': 'application/json' },
        body: JSON.stringify(data),
      });
      return r.ok ? r.json() : null;
    }
    const props = { ...info, ids: [message.id], audience: [b], name: randomUUID() };
    assert.equal(await send(c, 'publish', props), null);
    assert.equal(await send(a, 'publish', { ...props, restrict: true, audience: [] }), null);
    assert.ok(await send(a, 'publish', props));
    const row = (await send(b, 'catalog')).find((i) => i.name === props.name);
    assert.ok(row);
    const ref = { packageId: row.id };
    assert.equal(await send(c, 'details', ref), null);
    assert.equal(await send(c, 'preview', ref), null);
    const preview = await send(b, 'preview', ref);
    assert.ok(preview);
    assert.ok(await send(b, 'apply', { ...ref, confirm: true, token: preview.token }));
    assert.ok(await send(a, 'publish', { ...props, version: '2.0', audience: [c] }));
    assert.equal((await send(c, 'catalog')).filter((i) => i.name === props.name).length, 1);
    assert.equal((await send(b, 'catalog')).find((i) => i.name === props.name).version, '1.0');
    assert.ok(await send(a, 'withdraw', { publication: true, id: row.id }));
    assert.equal(await send(b, 'details', ref), null);
    const clone = await db.message.findFirstOrThrow({ where: { userId: b } });
    assert.notEqual(clone.id, message.id);
    assert.equal(clone.content, message.content);
  },
);

test(
  'Pacote dinâmico reconstrói atalho, Hub, duas saídas e variáveis sem ativar fluxo',
  { skip: !process.env.RESOURCES_QA },
  async () => {
    const u = new URL(process.env.DATABASE_URL);
    assert.equal(u.host, '127.0.0.1:55431');
    assert.equal(u.pathname, '/console390_test');
    const db = require('../src/lib/prisma');
    const { inventory } = require('../src/resources/transfer');
    const { example } = await import('../../frontend/src/automation/example.js');
    const { link } = await import('../src/lib/engine.mjs');
    const [a, b] = [randomUUID(), randomUUID()];
    await db.user.createMany({
      data: [a, b].map((id) => ({ id, name: 'QA', email: id + '@example.invalid', password: '!' })),
    });
    const preset = await db.descriptionShortcut.create({
      data: { userId: a, name: 'Rejeição', description: 'Rejeição XXX em NF-e', digit: 1 },
    });
    const vars = ['codigo_rejeicao', 'resolucao_rejeicao', 'titulo_rejeicao'].map((name) => ({
      id: randomUUID(),
      name,
      label: name,
      kind: 'slot',
    }));
    const text = '{{titulo_rejeicao}}\n{{resolucao_rejeicao}}';
    const base = await db.message.create({
      data: { userId: a, title: 'Modelo', content: text, topic: 'Fiscal' },
    });
    const nodes = example(preset, base.id, vars);
    const lookup = nodes[5];
    lookup.results = [
      { id: 'content', property: 'value', slot: vars[1].id, name: 'orientacao' },
      { id: 'title', property: 'title', slot: vars[2].id, name: 'titulo' },
    ];
    delete lookup.slot;
    delete lookup.name;
    const draft = {
      autoUpdateVariables: false,
      id: 'dynamic',
      name: 'Dinâmica',
      type: 'both',
      trigger: 'shortcut',
      shortcut: preset.id,
      order: 1,
      first: 'base',
      nodes,
    };
    const bindings = {
      [base.id]: { text, spans: [link(vars[2], 0), link(vars[1], text.indexOf('{{resolucao'))] },
    };
    await db.automationStudio.create({
      data: {
        userId: a,
        revision: 1,
        configuration: { version: 1, vars, flows: [{ draft, live: draft }], bindings },
      },
    });
    const { items } = await inventory(db, a);
    const pack = manifest(
      items,
      items.map((i) => i.id),
      info,
    );
    assert.ok(pack.items.find((i) => i.kind === 'flow').dynamic);
    const preview = await db.$transaction((tx) => plan(tx, b, pack));
    await db.$transaction((tx) => plan(tx, b, pack, {}, true, preview.token));
    const { lib } = await inventory(db, b);
    const flow = lib.flows[0];
    assert.equal(flow.live, null);
    assert.equal(flow.draft.autoUpdateVariables, false);
    assert.equal(flow.draft.shortcut, lib.presets[0].id);
    assert.notEqual(flow.draft.shortcut, preset.id);
    assert.equal(flow.draft.nodes[5].results[1].slot, lib.vars[2].id);
    assert.equal(lib.bindings[lib.hub[0].id].spans[0].id, lib.vars[2].id);
    assert.equal((await inventory(db, a)).lib.flows[0].live.id, 'dynamic');
    await db.$disconnect();
  },
);
