import { display } from '../components/values.js';
export const norm = (v) =>
  String(v ?? '')
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase();
export function searchRow(f, items) {
  return [f.title, f.tag, f.value, f.node.id, f.group, items[f.node.index]?.n ?? ''];
}
export function terms([title, tag, value, id, group, n]) {
  return norm([title, tag, value, display(tag, value), id, group, n].join(' '));
}
// Index offsets correspond to XML order in the session, not item numbers.
export function engine() {
  const index = [];
  return ({ type, rows, query }) => {
    if (type === 'append') {
      for (const row of rows) index.push(terms(row));
      return;
    }
    const hits = [];
    for (let i = 0; i < index.length; i++) if (index[i].includes(query)) hits.push(i);
    return Uint32Array.from(hits);
  };
}
