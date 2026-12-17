// As chaves globais v1 não identificam o dono. Nunca ler nem migrá-las automaticamente.
const key = (id) => 'deskhub:attendance-draft:v2:' + id;
export function readDraft(userId) {
  try {
    const draft = JSON.parse(localStorage.getItem(key(userId)));
    if (
      draft?.schemaVersion === 2 &&
      userId &&
      draft.userId === userId &&
      draft.draftId &&
      Number.isInteger(draft.revision) &&
      draft.form &&
      ['phone', 'ticket'].includes(draft.attendanceType)
    )
      return draft;
  } catch {
    /* Não restaurar dados corrompidos. */
  }
  return null;
}

function sameRevision(current, draft) {
  return (
    current?.draftId === draft.draftId &&
    current.revision === draft.revision &&
    JSON.stringify(current.form) === JSON.stringify(draft.form)
  );
}

export function checkDraft(draft) {
  const current = readDraft(draft.userId);
  if (current && !sameRevision(current, draft)) {
    throw new Error('Rascunho alterado em outra aba. Recarregue a página.');
  }
}

export function saveDraft(draft) {
  const current = readDraft(draft.userId);
  if (
    current &&
    (current.draftId !== draft.draftId ||
      current.revision > draft.revision ||
      (current.revision === draft.revision && !sameRevision(current, draft)))
  ) {
    throw new Error('Outro rascunho está pendente. Recarregue a página.');
  }
  localStorage.setItem(key(draft.userId), JSON.stringify(draft));
}

export function clearDraft(draft) {
  const current = readDraft(draft.userId);
  if (!sameRevision(current, draft)) return false;
  localStorage.removeItem(key(draft.userId));
  return true;
}

// randomUUID exige contexto seguro. A versão web também roda em redes locais HTTP.
export function newDraftId() {
  if (crypto.randomUUID) return crypto.randomUUID();
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  bytes[6] = (bytes[6] & 15) | 64;
  bytes[8] = (bytes[8] & 63) | 128;
  return Array.from(
    bytes,
    (byte, i) => ([4, 6, 8, 10].includes(i) ? '-' : '') + byte.toString(16).padStart(2, '0'),
  ).join('');
}
