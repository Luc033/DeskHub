import { createContext, useContext } from 'react';
import defaults from './defaults.json' with { type: 'json' };
import { destination } from './destination.js';
export const Context = createContext(null);
export const useCatalog = () => useContext(Context);
export const fold = (s) =>
  (s ?? '').normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
export const matches = (item, q) =>
  [item.name, item.command, item.aliases, item.value].some((x) =>
    fold(x).includes(fold(q)),
  );
export const fallback = {
  items: defaults.map((d) => ({
    ...d,
    id: 'default:' + d.defaultKey,
    destination: destination(d.value),
    configured: true,
  })),
  visuals: [],
};
export function buildCatalog(data) {
  const visuals = new Map(
    [...fallback.items, ...data.visuals].map((v) => [v.destination, v]),
  );
  const seen = new Set();
  const active = data.items.filter((i) => {
    if (i.archivedAt || i.represented) return false;
    const key = JSON.stringify([i.name, i.command, i.value]);
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
  return { ...data, visuals, active };
}
