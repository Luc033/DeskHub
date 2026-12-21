import { apiCall } from '../lib/api';
export async function studio(data) {
  const res = await apiCall(
    '/api/studio',
    data
      ? { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data) }
      : {},
  );
  const result = await res.json();
  if (!res.ok) throw Error(result.error || 'Falha ao carregar automações.');
  return result;
}
export const empty = { vars: [], hub: [], flows: [], bindings: {}, presets: [] };
