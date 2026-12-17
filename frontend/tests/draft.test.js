import test from 'node:test';
import assert from 'node:assert/strict';
import { attendanceSession } from '../src/lib/attendanceSession.js';
import { readDraft, clearDraft } from '../src/lib/attendanceDraftStorage.js';

test('rede interrompida e revisão mais nova durante criação', async (t) => {
  const store = new Map([
    ['deskhub_token', 'temporary'],
    ['deskhub_attendance_draft', '{}'],
  ]);
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: {
      getItem: (k) => store.get(k) ?? null,
      setItem: (k, v) => store.set(k, v),
      removeItem: (k) => store.delete(k),
    },
  });
  const initial = {
    userId: 'a',
    schemaVersion: 2,
    revision: 0,
    draftId: 'one',
    attendanceType: 'ticket',
  };
  const first = attendanceSession(initial);
  first.record({ notes: 'início' });
  const failed = t.mock.method(globalThis, 'fetch', async () => {
    throw new Error('offline');
  });
  await assert.rejects(first.persist());
  const old = readDraft('a');
  assert.equal(old.form.notes, 'início');
  assert.equal(readDraft('b'), null);
  assert.ok(!JSON.stringify(old).includes('temporary'));
  const next = attendanceSession(old);
  let creates = 0;
  failed.mock.mockImplementation(async (path, options) => {
    if (options.method === 'POST') {
      creates++;
      next.record({ notes: 'nova revisão' });
    }
    return Response.json({ ...JSON.parse(options.body), id: 'one' });
  });
  await next.persist();
  assert.equal(clearDraft(old), false);
  assert.equal(readDraft('a').form.notes, 'nova revisão');
  assert.equal(readDraft('a').attendanceId, 'one');
  await next.persist(true);
  assert.equal(creates, 1);
  assert.equal(readDraft('a'), null);
  assert.ok(store.has('deskhub_attendance_draft'));
});

test('duas abas com a mesma revisão não sobrescrevem a primeira edição', async (t) => {
  const store = new Map([['deskhub_token', 'temporary']]);
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: {
      getItem: (key) => store.get(key) ?? null,
      setItem: (key, value) => store.set(key, value),
      removeItem: (key) => store.delete(key),
    },
  });
  const initial = {
    userId: 'a',
    schemaVersion: 2,
    revision: 0,
    draftId: 'one',
    attendanceType: 'ticket',
  };
  attendanceSession(initial).record({ notes: 'início' });
  const first = attendanceSession(readDraft('a'));
  const second = attendanceSession(readDraft('a'));
  first.record({ notes: 'primeira aba' });
  assert.throws(() => second.record({ notes: 'segunda aba' }), /rascunho/i);
  assert.throws(() => second.record({ notes: 'outra tecla' }), /rascunho/i);
  const send = t.mock.method(globalThis, 'fetch', async () => Response.json({}));
  await assert.rejects(second.persist(true), /rascunho/i);
  assert.equal(send.mock.callCount(), 0);
  assert.equal(readDraft('a').form.notes, 'primeira aba');
});
