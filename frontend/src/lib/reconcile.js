import { apiCall } from './api.js';
import { recordId, clearDraft, checkDraft } from './attendanceDraftStorage.js';
const keys = [
  'clientName',
  'ticket',
  'descricao',
  'cnpj',
  'companyName',
  'tratativa',
  'cnpjSnapshotId',
  'notes',
  'category',
  'automationMeta',
];
export const fieldsOf = (row) => Object.fromEntries(keys.map((k) => [k, row[k] ?? null]));
export function matches(form, row) {
  return !!form && keys.every((k) => (form[k] ?? null) === (row[k] ?? null));
}
export async function reconcile(d, signal) {
  const unavailable = {
    draft: d,
    blocked: Boolean(d.attendanceId && !d.base),
    status: 'Sem confirmação do servidor',
  };
  try {
    const r = await apiCall('/api/attendances/' + encodeURIComponent(recordId(d)), { signal });
    checkDraft(d, true);
    if (r.status === 404)
      return d.attendanceId
        ? { ...unavailable, status: 'Registro indisponível', blocked: true }
        : { draft: d, status: d.sync === 'failed' ? 'Falha ao salvar' : 'Novo · alterações pendentes' };
    if (!r.ok) return unavailable;
    const row = await r.json();
    if (row.id !== recordId(d) || row.type !== d.attendanceType)
      return { ...unavailable, blocked: true };
    if (signal?.aborted) return null;
    const final = row.status === 'finalized';
    if (matches(d.form, row) || (final && d.frozen && matches(d.frozen, row))) {
      // A live write still owns its key. The writing tab removes it on acknowledgement.
      const editing = 'dh:editing:' + d.userId + ':' + recordId(d) + ':';
      if (
        d.sync !== 'saving' ||
        !Object.keys(localStorage).some(
          (k) => k.startsWith(editing) && Number(localStorage.getItem(k)) > Date.now(),
        )
      )
        clearDraft(d);
      return null;
    }
    if (final) return { draft: d, row, status: 'Finalizado · cópia local diferente', blocked: true };
    const conflict = !matches(d.base, row) && !matches(d.sending, row);
    return {
      draft: d,
      row,
      conflict,
      status: conflict
        ? matches(d.base, d.form)
          ? 'Servidor mais recente'
          : 'Conflito de edição'
        : d.sync === 'failed'
          ? 'Falha ao salvar'
          : 'Alterações locais pendentes',
    };
  } catch {
    return unavailable;
  }
}
export function resumed({ draft, row }) {
  checkDraft(draft, true);
  if (!row) return draft;
  const form = { ...draft.form };
  if (row.automationMeta && form.automationMeta) {
    const { opened, agent, zone } = JSON.parse(row.automationMeta);
    form.automationMeta = JSON.stringify({ ...JSON.parse(form.automationMeta), opened, agent, zone });
  }
  return { ...draft, attendanceId: row.id, serverRevision:row.revision, dailyNumber: row.dailyNumber, openedAt: row.openedAt, number:row.number, base: fieldsOf(row), form, originalForm: draft.form };
}
