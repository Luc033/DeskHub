import { matches } from './reconcile.js';
import { sessionMarker } from './api.js';
import {
  newDraftId,
  currentDraft,
  checkDraft,
  saveDraft,
  clearDraft,
} from './attendanceDraftStorage.js';
import { apiCall } from './api.js';

// Uma fila por modal. O mesmo UUID é reutilizado mesmo após perder a resposta do POST.
export function attendanceSession(initial) {
  let latest = { ...initial, form: initial.originalForm || initial.form };
  delete latest.originalForm;
  // Display metadata belongs to the tab, not the saved draft.
  delete latest.dailyNumber;
  delete latest.number;
  delete latest.openedAt;
  let stored = !!initial.revision;
  let fork = null;
  function stage(changes) {
    checkDraft(latest, stored);
    const updated = { ...latest, ...changes };
    saveDraft(updated);
    latest = updated;
    stored = true;
  }
  let id = initial.attendanceId;
  let dailyNumber = initial.dailyNumber;
  let base = initial.base;
  let recordError;
  let queue = Promise.resolve();
  const token = sessionMarker();
  const editorId=newDraftId();
  let serverRevision=initial.serverRevision;
  delete latest.serverRevision;

  function record(form) {
    const next = {
      ...latest,
      attendanceId: id,
      base,
      form,
      updatedAt: new Date().toISOString(),
      revision: latest.revision + 1,
    };
    try {
      if (fork) throw Error('Conflito de rascunho em outra aba.');
      stage({ ...next, sync: 'pending' });
      recordError = null;
    } catch (error) {
      recordError = error;
      if (error.message.includes('Conflito')) {
        fork = {
          ...next,
          copyId: fork?.copyId || newDraftId(),
          revision: (fork?.revision || next.revision) + 1,
          sync: 'conflict',
        };
        saveDraft(fork);
      }
      throw error;
    }
  }

  let uncertain;
  async function reconcileWrite() {
    if (!uncertain) return;
    if (!token || token !== sessionMarker()) throw Error('Sessão alterada.');
    const pending = uncertain;
    const result = await apiCall('/api/attendances/' + encodeURIComponent(id || initial.draftId), {method:'GET'});
    if (result.status === 404 && !id && pending.method === 'POST') {
      uncertain = null;
      return;
    }
    if (!result.ok) throw Error('Falha ao salvar atendimento. Confira a conexão.');
    const row = await result.json();
    if (row.id !== (id || initial.draftId) || row.status !== 'in_progress' ||
        (!matches(pending.body, row) && !matches(base, row)))
      throw Error('Atendimento alterado ou finalizado. Rascunho preservado.');
    id = row.id;
    serverRevision = row.revision;
    base = Object.fromEntries(Object.keys(latest.form).map(k => [k, row[k]]));
    uncertain = null;
    return row;
  }
  async function send(path, method, body) {
    if (!token || token !== sessionMarker()) throw new Error('Sessão alterada.');
    uncertain = { method, body };
    const response = await apiCall('/api/attendances' + path, {
      method,
      headers: { 'Content-Type': 'application/json', 'X-DeskHub-Editor':editorId },
      body: JSON.stringify(body),
    });
    if (!response.ok && response.status < 500) uncertain = null;
    if (response.status === 409 || response.status === 404)
      throw new Error('Atendimento alterado, finalizado ou indisponível. Rascunho preservado.');
    if (
      response.status === 400 &&
      (
        await response
          .clone()
          .json()
          .catch(() => null)
      )?.code === 'INVALID_SNAPSHOT'
    )
      throw new Error('Cadastro indisponível. Consulte o CNPJ novamente. Rascunho preservado.');
    if (!response.ok) throw new Error('Falha ao salvar atendimento.');
    if (method === 'POST' && response.status === 201)
      base = Object.fromEntries(
        Object.keys(body)
          .filter((k) => k !== 'draftId' && k !== 'type')
          .map((k) => [k, body[k]]),
      );
    const row = await response.json();
    uncertain = null;
    return row;
  }

  function persist(finalize = false, frozen) {
    const snapshot = latest;
    async function write() {
      if (recordError) throw recordError;
      const confirmed = await reconcileWrite();
      stage({ sync: 'saving', sending: snapshot.form, frozen: frozen || null });
      const { form, attendanceType: type, draftId } = snapshot;
      if (!id) {
        if (!base) {
          base = form;
          stage({ base });
        }
        const row = await send('', 'POST', { ...form, type, draftId });
        id = row.id;
        dailyNumber = row.dailyNumber;
        stage({ attendanceId: id, base });
      }
      const row = !finalize && confirmed && matches(form,confirmed) ? confirmed : await send('/' + encodeURIComponent(id) + (finalize ? '/finalize' : ''), 'PUT', {
        ...(frozen || form),
        type,
        base,
      });
      serverRevision=row.revision;
      base = Object.fromEntries(Object.keys(form).map((k) => [k, row[k]]));
      if (snapshot.revision === latest.revision) {
        clearDraft(snapshot);
        stored = false;
        latest = { ...latest, attendanceId: id, base, sending: null, frozen: null };
      } else stage({ attendanceId: id, base, sending: null, frozen: null, sync: 'pending' });
      return dailyNumber ? { ...row, dailyNumber } : row;
    }
    queue = queue
      .catch(() => {})
      .then(write)
      .catch((e) => {
        if (!recordError && stored && latest.revision === snapshot.revision) {
          try {
            stage({ sync: 'failed' });
          } catch {
            /* preserve newer copy */
          }
        }
        throw e;
      });
    return queue;
  }
  return { settled:()=>queue, identity:()=>({id:id || initial.draftId,draft:!id,revision:serverRevision,editorId}), record, persist, revision: () => latest.revision, local: () => currentDraft(fork || latest) };
}
