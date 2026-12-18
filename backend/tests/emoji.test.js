const test = require('node:test'),
  assert = require('node:assert/strict'),
  { randomUUID } = require('node:crypto');
const { defaults, destination } = require('../src/emojis/generated');
const url = new URL(process.env.DATABASE_URL);
assert.equal(url.hostname, '127.0.0.1');
assert.equal(url.pathname, '/deskhub_test');
process.env.JWT_SECRET = randomUUID();
const db = require('../src/lib/prisma'),
  express = require('express'),
  jwt = require('jsonwebtoken');
test('paridade, sintaxe literal e caminhos distintos', () => {
  require('child_process').execFileSync(process.execPath, [
    '../scripts/emoji-manifest.cjs',
    '--check',
  ]);
  assert.equal(new Set(defaults.map((d) => destination(d.value))).size, 20);
  assert.equal(
    destination('[sair](images/sign-out.png))'),
    'images/sign-out.png',
  );
  assert.equal(destination('![x](A(b)?q=1#F)'), 'A(b)?q=1#F');
  for (const x of ['[abc](images/cog.png)', '🙂', '\\![x](a)', '`![x](a)`'])
    assert.equal(destination(x), null);
});
test('HTTP PostgreSQL • conciliação, conflito, isolamento, aliases e arquivo', async (t) => {
  const app = express()
    .use(express.json())
    .use('/api', require('../src/routers/routes'));
  const server = app.listen(0, '127.0.0.1');
  await require('events').once(server, 'listening');
  const a = randomUUID(),
    b = randomUUID(),
    owners = { userId: { in: [a, b] } };
  t.after(async () => {
    server.close();
    await db.emoji.deleteMany({ where: owners });
    await db.user.deleteMany({ where: { id: owners.userId } });
    await db.$disconnect();
  });
  for (const id of [a, b])
    await db.user.create({
      data: {
        id,
        name: 'Fictício',
        email: id + '@example.invalid',
        password: '!',
      },
    });
  const call = async (
    path = '/catalog',
    method = 'GET',
    body,
    id = a,
    status = 200,
  ) => {
    const r = await fetch(
      'http://127.0.0.1:' + server.address().port + '/api/emojis' + path,
      {
        method,
        headers: {
          'Content-Type': 'application/json',
          Authorization: id
            ? 'Bearer ' + jwt.sign({ id }, process.env.JWT_SECRET)
            : '',
        },
        body: JSON.stringify(body),
      },
    );
    const result = await r.text();
    assert.equal(r.status, status, result.slice(0, 180));
    return result && JSON.parse(result);
  };
  await call('/catalog', 'GET', undefined, null, 401);
  assert.equal((await call()).items.length, 20);
  const key = '/default:central';
  await call(key, 'PUT', {
    name: 'Central pessoal',
    previewColor: '#123abc',
    previewIcon: 'Star',
  });
  assert.equal((await call()).items[1].previewIcon, 'Star');
  assert.equal(
    (await call('/catalog', 'GET', undefined, b)).items[1].name,
    'Central',
  );
  await call(key, 'DELETE', {}, a, 204);
  assert.ok((await call()).items[1].archivedAt);
  await call(key + '/restore', 'PUT', {});
  await call(key + '/reset', 'PUT', {});
  assert.equal((await call()).items[1].previewIcon, 'LayoutGrid');
  const data = defaults.map(({ name, value }) => ({
    userId: b,
    name,
    value,
    command: 'legado',
  }));
  await db.emoji.createMany({ data: [...data, data[0]] });
  const legacy = await db.emoji.findFirstOrThrow({
    where: { userId: b, value: defaults[0].value },
  });
  const legacyPath = '/' + legacy.id;
  await call(
    legacyPath,
    'PUT',
    { previewIcon: 'Phone', previewColor: '#123456' },
    b,
  );
  await call(legacyPath + '/reset', 'PUT', {}, b);
  const stored = await db.emoji.findUniqueOrThrow({ where: { id: legacy.id } });
  assert.deepEqual(stored, { ...legacy, revision: legacy.revision + 2 });
  const all = await call('/catalog', 'GET', undefined, b);
  assert.equal(all.items.filter((i) => !i.represented).length, 21);
  const value = '  ![X](test(a)?a#B)  ',
    props = {
      name: 'Cliente',
      value,
      command: 'ação_1.a-b',
      previewIcon: 'Heart',
      previewColor: '#123456',
    };
  for (const invalid of [
    { userId: b },
    { previewIcon: 'eval' },
    { previewColor: 'red' },
    { value: '<svg />' },
    { command: '::a' },
    { value: 'x'.repeat(4097) },
    { previewAliases: {} },
  ])
    await call(
      '',
      'POST',
      { ...props, ...invalid },
      a,
      invalid.userId || invalid.previewAliases ? 400 : 422,
    );
  const item = await call('', 'POST', props, a, 201),
    p = '/' + item.id;
  assert.equal(item.value, value);
  await call('', 'POST', props, a, 409);
  await call(p, 'DELETE', {}, b, 404);
  await call(p + '/restore', 'PUT', {}, b, 404);
  await call(p, 'PUT', { value: 'x' }, b, 404);
  const shared = await call(
    '',
    'POST',
    {
      ...props,
      command: null,
      value: '![outro](test(a)?a#B)',
      previewIcon: 'Phone',
    },
    a,
    201,
  );
  assert.ok(
    (await call()).items.slice(0, 2).every((i) => i.previewIcon === 'Phone'),
  );
  const latest = await call();
  await call('/' + shared.id, 'PUT', {
    version: latest.version,
    name: 'Variante',
  });
  await call(p, 'PUT', { version: latest.version, name: 'Conflito' }, a, 409);
  assert.equal(
    (await call('/catalog', 'GET', undefined, b)).visuals.some(
      (v) => v.destination === 'test(a)?a#B',
    ),
    false,
  );
  const writes = await Promise.allSettled(
    ['A', 'B'].map((name) => call(p, 'PUT', { name, revision: 1 })),
  );
  assert.equal(writes.filter((r) => r.status === 'fulfilled').length, 1);
  assert.equal(writes.find((r) => r.status === 'rejected').reason.actual, 409);
  await call(p, 'PUT', {
    value: '![x](new)',
    previewIcon: 'Check',
    previewColor: 'info',
  });
  await call('/' + shared.id, 'DELETE', {}, a, 204);
  assert.ok(
    (await call()).visuals.find(
      (i) => i.destination === 'test(a)?a#B' && i.previewIcon === 'Phone',
    ),
  );
  assert.equal((await call('')).length, 1);
  await call('/' + shared.id + '/restore', 'PUT', {});
  assert.equal((await call('')).length, 2);
  const start = performance.now();
  await db.emoji.createMany({
    data: Array.from({ length: 498 }, (_, i) => ({
      userId: a,
      name: 'Texto ' + i,
      value: '🙂',
    })),
  });
  const time = performance.now();
  assert.equal((await call()).items.length, 520);
  console.log(
    '500 + 20 • seed e GET local (ms)',
    time - start,
    performance.now() - time,
  );
});
