const legacy = (id) => 'deskhub:attendance-draft:v2:' + id;
const prefix = (id) => 'deskhub:attendance-draft:v3:' + encodeURIComponent(id) + ':';
const key = (d) => prefix(d.userId) + (d.copyId || d.draftId);
export const recordId = (d) => d.attendanceId || d.draftId;
function read(k, user) {
  try {
    const d = JSON.parse(localStorage.getItem(k));
    if (
      user &&
      d?.userId === user &&
      [2, 3].includes(d.schemaVersion) &&
      d.draftId &&
      Number.isInteger(d.revision) &&
      d.form &&
      ['phone', 'ticket'].includes(d.attendanceType) &&
      (k === key(d) || k === legacy(user))
    )
      return d;
  } catch {
    /* Preserve unreadable entries. */
  }
  return null;
}
const indices = new Set();
export function drafts(user) {
  const keys = new Set([legacy(user), ...indices]);
  try {
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (k?.startsWith(prefix(user))) keys.add(k);
    }
  } catch {
    /* Storage unavailable */
  }
  return [...keys]
    .filter((k) => k === legacy(user) || k.startsWith(prefix(user)))
    .map((k) => read(k, user))
    .filter(Boolean)
    .sort((a, b) => String(b.updatedAt).localeCompare(String(a.updatedAt)));
}
export const readDraft = (user) => drafts(user).find((d) => !d.copyId) ?? drafts(user)[0] ?? null;
export function currentDraft(d) {
  const old = read(legacy(d.userId), d.userId);
  return read(key(d), d.userId) || (!d.copyId && old?.draftId === d.draftId ? old : null);
}
function same(a, b) {
  return (
    a?.draftId === b.draftId &&
    a.revision === b.revision &&
    JSON.stringify(a.form) === JSON.stringify(b.form)
  );
}
export function checkDraft(d, required = false) {
  const current = currentDraft(d);
  if ((current || required) && !same(current, d))
    throw Error('Conflito de rascunho com outra aba. Compare as versões na recuperação.');
}
export function saveDraft(d) {
  const current = currentDraft(d);
  if (
    current &&
    (current.revision > d.revision || (current.revision === d.revision && !same(current, d)))
  )
    throw Error('Conflito de rascunho entre abas.');
  const old = read(legacy(d.userId), d.userId);
  localStorage.setItem(key(d), JSON.stringify({ ...d, schemaVersion: 3 }));
  indices.add(key(d));
  if (!d.copyId && old && same(old, current || {}) && same(read(legacy(d.userId), d.userId), old))
    localStorage.removeItem(legacy(d.userId));
}
export function clearDraft(d) {
  if (!same(currentDraft(d), d)) return false;
  localStorage.removeItem(read(key(d), d.userId) ? key(d) : legacy(d.userId));
  indices.delete(key(d));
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
