const { test } = require('node:test');
const assert = require('node:assert/strict');
const { randomUUID } = require('node:crypto');
const { normalize, defaults, configSchema, consult } = require('../src/services/bible/providers');
const { record } = require('../src/services/bible/acquisition');

const payload = {
  translation: {
    identifier: 'blivre',
    name: 'Bíblia Livre (Textus Receptus, February 2018)',
    language_code: 'por',
    license: 'CC BY 3.0 BR (https://creativecommons.org/licenses/by/3.0/br/)',
  },
  random_verse: { book_id: 'JHN', chapter: 3, verse: 16, text: '  Amostra sintética de teste.  ' },
};
const sample = normalize('bible', payload, defaults);
test('Transporte rejeita HTML, redirecionamento, JSON inválido, timeout e excesso de bytes', async () => {
  const { Readable } = require('node:stream');
  const { EventEmitter } = require('node:events');
  const { download } = require('../src/services/bible/providers');
  function mock(statusCode, content, body, retry) {
    return (url, options, callback) => {
      const stream = Readable.from([Buffer.from(body)]);
      Object.assign(stream, {
        statusCode,
        headers: { 'content-type': content, 'retry-after': retry },
      });
      callback(stream);
      return new EventEmitter();
    };
  }
  for (const args of [
    [200, 'text/html', '{}'],
    [301, 'application/json', '{}'],
    [200, 'application/json', '{'],
    [200, 'application/json', JSON.stringify('x'.repeat(16385))],
  ]) {
    await assert.rejects(download('test', undefined, mock(...args)));
  }
  for (const retry of ['600', new Date(Date.now() + 600000).toUTCString()]) {
    await assert.rejects(
      download('test', undefined, mock(429, 'application/json', '{}', retry)),
      (err) => err.status === 429 && err.retry > 595000 && err.retry <= 600000,
    );
  }
  const controller = new AbortController();
  const result = consult('bible', defaults, controller.signal, async () => {
    controller.abort(new DOMException('Tempo esgotado', 'TimeoutError'));
    return payload;
  });
  await assert.rejects(result, { name: 'TimeoutError' });
});
test('Contrato, escopo, licença, edição, preservação e cancelamento', async () => {
  assert.equal(sample.text, payload.random_verse.text);
  assert.equal(sample.bookName, 'João');
  for (const change of [
    { identifier: 'web' },
    { name: 'Outra edição' },
    { license: '' },
    { language_code: 'eng' },
  ])
    assert.throws(() =>
      normalize(
        'bible',
        { ...payload, translation: { ...payload.translation, ...change } },
        defaults,
      ),
    );
  for (const change of [
    { book_id: 'XYZ' },
    { chapter: -1 },
    { chapter: 22 },
    { verse: 0 },
    { text: '<script>' },
    { text: ' ' },
    { text: 'x'.repeat(4097) },
  ])
    assert.throws(() =>
      normalize(
        'bible',
        { ...payload, random_verse: { ...payload.random_verse, ...change } },
        defaults,
      ),
    );
  assert.throws(() => normalize('bible', payload, { ...defaults, scope: 'psalms' }));
  await assert.rejects(consult('bible', defaults, AbortSignal.abort(), async () => payload));
  for (const patch of [
    { daily: 101 },
    { gap: 0 },
    { timeout: 6 },
    { secondary: 'bible' },
    { primary: 'midvash' },
    { attempts: 3 },
    { translation: 'unknown' },
  ])
    assert.equal(configSchema.safeParse({ ...defaults, ...patch }).success, false);
});
test('Livro específico limita a aquisição aos 66 livros cadastrados', async () => {
  const { books } = require('../src/services/bible/providers');
  assert.equal(Object.keys(books).length, 66);
  for (const scope of Object.keys(books)) {
    const c = configSchema.parse({ ...defaults, scope });
    const v = await consult('bible', c, new AbortController().signal, async (url) => {
      assert.equal(url, 'https://bible-api.com/data/blivre/random/' + scope);
      return { ...payload, random_verse: { ...payload.random_verse, chapter: 1, book_id: scope } };
    });
    assert.equal(v.bookId, scope);
    if (scope !== 'JHN') assert.throws(() => normalize('bible', payload, c));
  }
  for (const scope of ['single', 'XYZ', 'JHN,GEN'])
    assert.equal(configSchema.safeParse({ ...defaults, scope }).success, false);
});
test('Suspensão após três falhas, Retry-After e recuperação', () => {
  let state = {};
  for (let i = 0; i < 3; i++) state = record(state, 'failed', 10, 0, 1000);
  assert.equal(state.until, 301000);
  state = record(state, 'limited', 10, 7200000, 1000);
  assert.ok(state.until >= 7201000 && state.until <= 7211000);
  for (let i = 0; i < 120; i++) state = record(state, 'duplicate', 5, 0, 1000);
  assert.equal(state.times.length, 100);
  assert.equal(state.until, 0);
  assert.equal(state.duplicates, 120);
});
test(
  'Acervo vazio, fallback, orçamento, concorrência, seleção e confirmação individual',
  { skip: !process.env.CONSOLE_QA },
  async (t) => {
    const url = new URL(process.env.DATABASE_URL);
    assert.equal(url.hostname, '127.0.0.1');
    assert.equal(url.pathname, '/console390_test');
    const db = require('../src/lib/prisma');
    const { acquire, store } = require('../src/services/bible/acquisition');
    const { confirm, next, counts, selectLocal } = require('../src/services/bible/selection');
    const where = { id: 1 };
    const config = { ...defaults, translation: 'bpm', secondary: 'midvash', daily: 2 };
    assert.equal(await db.bibleVerse.count(), 0);
    const a = randomUUID(),
      b = randomUUID();
    t.after(() => db.$disconnect());
    await db.user.createMany({
      data: [a, b].map((id) => ({ id, name: 'QA', password: '!', email: id + '@example.invalid' })),
    });
    await db.bibleControl.update({ where, data: { config } });
    let tries = 0;
    const fetchOne = async (provider, c, signal) => {
      tries++;
      if (provider === 'bible') throw Object.assign(new Error(), { status: 429, retry: 600000 });
      assert.equal(signal.aborted, false);
      return { ...sample, translationId: 'bpm', provider };
    };
    assert.equal(await acquire(false, fetchOne), 'off');
    const results = await Promise.all(Array.from({ length: 10 }, () => acquire(true, fetchOne)));
    assert.ok(results.every((r) => r === 'limited'));
    assert.equal(tries, 1);
    assert.equal(await acquire(true, fetchOne), 'suspended');
    assert.equal(tries, 1);
    const saved = await db.bibleControl.findUniqueOrThrow({ where });
    saved.stats.bible.until = 0;
    saved.stats.bible.at = Date.now() - 65000;
    await db.bibleControl.update({ where, data: { stats: saved.stats, lastCall: null } });
    assert.equal(await acquire(true, fetchOne), 'wait');
    assert.equal(tries, 1);
    saved.stats.bible.requests = [Date.now() - 65000];
    await db.bibleControl.update({ where, data: { stats: saved.stats, lastCall: null } });
    assert.equal(
      await acquire(true, async (provider) => {
        tries++;
        return { ...sample, translationId: 'bpm', provider };
      }),
      'added',
    );
    assert.equal(tries, 2);
    assert.equal(await db.bibleVerse.count(), 1);
    await db.bibleControl.update({ where, data: { lastCall: null } });
    assert.equal(await acquire(true, fetchOne), 'budget');
    assert.equal((await next(a)).disabled, true);
    await db.consolePreference.createMany({
      data: [a, b].map((userId) => ({ userId, enabled: true, kind: 'bible' })),
    });
    const [first, second, other] = await Promise.all([next(a), next(a), next(b)]);
    assert.equal(first.token, second.token);
    assert.notEqual(first.token, other.token);
    assert.equal((await counts(a, config)).seen, 0);
    assert.equal(await confirm(b, first.token), false);
    const shown = await Promise.all([confirm(a, first.token), confirm(a, second.token)]);
    assert.equal(shown.filter(Boolean).length, 1);
    assert.equal((await counts(a, config)).seen, 1);
    assert.equal((await counts(b, config)).seen, 0);
    assert.equal((await next(a)).token, null);
    const now = Date.now();
    assert.equal(await selectLocal(db, a, config, 14, now + 13 * 86400000), null);
    assert.equal(await selectLocal(db, a, config, 14, now + 15 * 86400000), first.verse.id);
    const verse = { ...sample, translationId: 'bpm' };
    assert.equal(await store(db, verse), 'duplicate');
    assert.equal(await store(db, { ...verse, text: 'Divergência' }), 'divergent');
    assert.equal(await store(db, { ...verse, verse: 17 }), 'added');
    assert.notEqual(await selectLocal(db, a, config, 14, now + 15 * 86400000), first.verse.id);
    assert.equal(
      (await db.bibleVerse.findUnique({ where: { id: first.verse.id } })).text,
      sample.text,
    );
    assert.equal(await db.bibleHistory.count(), 1);
    const specific = { ...defaults, translation: 'bpm', scope: 'GEN' };
    await db.bibleControl.update({ where, data: { config: specific } });
    assert.equal(await store(db, { ...verse, bookId: 'GEN', bookName: 'Gênesis' }), 'added');
    assert.equal((await counts(a, specific)).total, 1);
    assert.equal((await next(a)).verse.bookId, 'GEN');
    assert.equal((await next(b)).verse.bookId, 'GEN');
    assert.equal(await db.bibleVerse.count(), 3);
  },
);

test('Janela móvel não libera uma rajada na mudança de dia', () => {
  const { quota } = require('../src/services/bible/acquisition');
  const now = Date.UTC(2026, 10, 11);
  const requests = Array.from({ length: 60 }, (_, i) => now - (61 - i) * 60000);
  const row = { config: { daily: 100 }, stats: { bible: { requests } } };
  assert.equal(quota(row, 'bible', now).reason, 'budget');
  assert.equal(quota(row, 'midvash', now).remaining, 40);
  assert.equal(quota(row, 'bible', now + 86400000).remaining, 60);
});
