import { checkDraft, saveDraft, clearDraft } from './attendanceDraftStorage.js';
import { apiCall } from './api.js';

// Uma fila por modal. O mesmo UUID é reutilizado mesmo após perder a resposta do POST.
export function attendanceSession(initial) {
  let latest = initial;
  let id = initial.attendanceId;
  let base = initial.base;
  let recordError;
  let queue = Promise.resolve();
  const token = localStorage.getItem('deskhub_token');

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
      checkDraft(latest);
      saveDraft(next);
      latest = next;
      recordError = null;
    } catch (error) {
      recordError = error;
      throw error;
    }
  }

  async function send(path, method, body) {
    if (!token || token !== localStorage.getItem('deskhub_token')) throw new Error('Sessão alterada.');
    const response = await apiCall('/api/attendances' + path, {
      method,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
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
    return response.json();
  }

  function persist(finalize = false) {
    const snapshot = latest;
    async function write() {
      if (recordError) throw recordError;
      checkDraft(latest);
      const { form, attendanceType: type, draftId } = snapshot;
      if (!id) {
        if (!base) {
          base = form;
          latest = { ...latest, base };
          saveDraft(latest);
        }
        const row = await send('', 'POST', { ...form, type, draftId });
        id = row.id;
      }
      const row = await send('/' + encodeURIComponent(id) + (finalize ? '/finalize' : ''), 'PUT', {
        ...form,
        type,
        base,
      });
      base = Object.fromEntries(Object.keys(form).map((k) => [k, row[k]]));
      latest = { ...latest, attendanceId: id, base };
      if (snapshot.revision === latest.revision) clearDraft(snapshot);
      else saveDraft(latest);
      return row;
    }
    queue = queue.catch(() => {}).then(write);
    return queue;
  }
  return { record, persist };
}
