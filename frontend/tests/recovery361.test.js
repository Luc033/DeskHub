import test from 'node:test';
import assert from 'node:assert/strict';
import { setSession } from '../src/lib/api.js';
import { attendanceSession } from '../src/lib/attendanceSession.js';
import { drafts, clearDraft, saveDraft, readDraft } from '../src/lib/attendanceDraftStorage.js';
import { reconcile, resumed } from '../src/lib/reconcile.js';

function setup() {
  setSession('qa');
  const store = new Map();
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: {
      get length() {
        return store.size;
      },
      key: (i) => Array.from(store.keys())[i],
      getItem: (k) => store.get(k) ?? null,
      setItem: (k, v) => store.set(k, v),
      removeItem: (k) => store.delete(k),
    },
  });
  return store;
}
const draft = {
  schemaVersion: 2,
  userId: 'alice',
  draftId: 'local',
  attendanceId: 'row',
  attendanceType: 'phone',
  revision: 2,
  form: { notes: 'local' },
  base: { notes: 'before' },
};
const row = { id: 'row', type: 'phone', status: 'in_progress', notes: 'remote' };
test('v2 com dono é convertido só na gravação, preservando os outros registros', () => {
  const store = setup();
  store.set('deskhub:attendance-draft:v2:alice', JSON.stringify(draft));
  const first = readDraft('alice');
  const converted = { ...first.form, clientName: 'Ana', automationMeta: '{}' };
  attendanceSession({ ...first, originalForm: first.form, form: converted }).record(converted);
  assert.equal(readDraft('alice').schemaVersion, 3);
  assert.equal(store.has('deskhub:attendance-draft:v2:alice'), false);
  saveDraft({ ...draft, draftId: 'second', attendanceId: null });
  assert.equal(drafts('alice').length, 2);
  assert.equal(drafts('bob').length, 0);
  assert.equal(clearDraft(first), false);
  assert.equal(drafts('alice').find((d) => d.draftId === 'local').form.clientName, 'Ana');
});
test('resposta de outro dispositivo, conflito, confirmação perdida e histórico finalizado', async (t) => {
  setup();
  saveDraft(draft);
  const remote = { ...row };
  t.mock.method(globalThis, 'fetch', async () => Response.json(remote));
  const conflict = await reconcile(draft);
  assert.equal(conflict.conflict, true);
  assert.equal(resumed(conflict).base.notes, 'remote');
  remote.notes = 'before';
  assert.equal((await reconcile(draft)).conflict, false);
  remote.status = 'finalized';
  assert.equal((await reconcile(draft)).blocked, true);
  assert.equal(drafts('alice').length, 1);
  remote.notes = 'local';
  assert.equal(await reconcile(draft), null);
  assert.equal(drafts('alice').length, 0);
});
test('revisão mais recente sobrevive a GET atrasado e a edição de outra aba tem cópia própria', async (t) => {
  setup();
  saveDraft(draft);
  const next = attendanceSession(draft),
    other = attendanceSession(draft);
  t.mock.method(globalThis, 'fetch', async () => {
    next.record({ notes: 'A' });
    return Response.json({ ...row, notes: 'local' });
  });
  await reconcile(draft);
  assert.throws(() => other.record({ notes: 'B' }), /Conflito/);
  assert.deepEqual(
    drafts('alice')
      .map((x) => x.form.notes)
      .sort(),
    ['A', 'B'],
  );
});

test('recuperar conserva vínculos e execuções únicas depois de perder a resposta do POST', async (t) => {
  setup();
  const meta = {
    version: 1,
    agent: 'Atendente',
    zone: 'America/Sao_Paulo',
    opened: '2026-12-21T09:00:00Z',
    ran: ['once'],
    notes: [],
    tratativa: [{ from: 0, to: 11, id: 'cliente', token: '{{cliente}}' }],
  };
  const base = {
    clientName: 'Rita',
    tratativa: '{{cliente}}',
    notes: '',
    automationMeta: JSON.stringify(meta),
  };
  const form = { ...base, notes: 'edição posterior' };
  const pending = { ...draft, draftId: row.id, attendanceId: null, base, form, sending: base };
  saveDraft(pending);
  const methods = [];
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    methods.push(options.method || 'GET');
    return Response.json({ ...row, ...(options.method === 'PUT' ? form : base) });
  });
  const recovered = resumed(await reconcile(pending));
  assert.equal(recovered.attendanceId, row.id);
  assert.deepEqual(JSON.parse(recovered.form.automationMeta), meta);
  const editor = attendanceSession(recovered);
  editor.record(recovered.form);
  await editor.persist();
  assert.deepEqual(methods, ['GET', 'PUT']);
  assert.equal(readDraft('alice'), null);
});
