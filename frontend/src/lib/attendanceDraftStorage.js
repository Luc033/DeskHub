// As chaves globais v1 não identificam o dono. Nunca ler nem migrá-las automaticamente.
const key = id => 'deskhub:attendance-draft:v2:' + id;
export function readDraft(userId) {
  try {
    const draft = JSON.parse(localStorage.getItem(key(userId)));
    if (draft?.schemaVersion === 2 && userId && draft.userId === userId &&
        draft.draftId && Number.isInteger(draft.revision) && draft.form &&
        ['phone','ticket'].includes(draft.attendanceType)) return draft;
  } catch { /* Não restaurar dados corrompidos. */ }
  return null;
}

export function saveDraft(draft) {
  const current = readDraft(draft.userId);
  if (current && (current.draftId !== draft.draftId || current.revision > draft.revision)) {
    throw new Error('Outro rascunho está pendente. Recarregue a página.');
  }
  localStorage.setItem(key(draft.userId), JSON.stringify(draft));
}

export function clearDraft(draft) {
  const current = readDraft(draft.userId);
  if (current?.draftId !== draft.draftId || current.revision !== draft.revision) return false;
  localStorage.removeItem(key(draft.userId));
  return true;
}
