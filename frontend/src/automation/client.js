import { apiCall, sessionMarker } from '../lib/api';

// Somente nomes vindos do catálogo autorizado da sessão. Cada tipo carrega um subconjunto.
const names = new Map();
globalThis.window?.addEventListener?.('deskhub:session', () => names.clear());
export function rememberFlowNames(flows, type) {
  if (!sessionMarker() || !Array.isArray(flows)) return;
  if (!type) names.clear();
  else names.delete(type);
  const entries = new Map();
  for (const { live, draft } of flows) {
    const flow = live || draft;
    if (flow?.name) entries.set(flow.id, flow.name);
  }
  names.set(type || 'studio', entries);
}
export function flowName(id) {
  let value;
  for (const entries of names.values()) value = entries.get(id) || value;
  return value;
}
export async function studio(data) {
  const session = sessionMarker();
  const res = await apiCall(
    '/api/studio',
    data
      ? { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data) }
      : {},
  );
  const result = await res.json();
  if (!res.ok) throw Error(result.error || 'Falha ao carregar automações.');
  if (session === sessionMarker()) rememberFlowNames(result.flows);
  return result;
}
export const empty = { vars: [], hub: [], flows: [], bindings: {}, presets: [] };
