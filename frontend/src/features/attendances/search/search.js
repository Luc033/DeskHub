import { operationalDate } from '../../../lib/kpi.js';

export const fields = { tratativa: 'Tratativa final', descricao: 'Descrição', notes: 'Anotações' };
export const periods = {
  all: 'Todo o histórico',
  today: 'Hoje',
  week: 'Últimos 7 dias',
  month: 'Últimos 30 dias',
  custom: 'Personalizado',
};
export const modes = {
  smart: 'Inteligente',
  exact: 'Frase exata',
  all: 'Todas as palavras',
  any: 'Qualquer palavra',
};
export const sorts = {
  relevance: 'Relevância',
  recent: 'Mais recentes',
  old: 'Mais antigos',
  number: 'Número decrescente',
};
export const statuses = { in_progress: 'Em progresso', finalized: 'Finalizado' };
export const types = { phone: 'Ligações', ticket: 'Tickets' };
export const defaults = {
  period: 'all',
  from: '',
  to: '',
  type: '',
  status: '',
  categories: [],
  cnpj: '',
  company: '',
  ticket: '',
  mode: 'smart',
  required: [],
  excluded: [],
  fields: ['tratativa'],
  sort: 'relevance',
};
const fold = (s) =>
  String(s ?? '')
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase();
const compact = (s) => fold(s).replace(/[^a-z0-9]/g, '');
const normalize = (s) => fold(s).trim().replace(/\s+/g, ' ');
const terms = (s) => [...new Set(normalize(s).split(' ').filter(Boolean))];

export function indexRows(rows) {
  return rows.map((r, index) => ({
    index,
    number: r.number,
    type: r.type,
    status: r.status,
    category: r.category,
    time: Date.parse(r.openedAt),
    day: operationalDate(r.openedAt),
    company: normalize(r.companyName),
    cnpj: compact(r.cnpj),
    ticket: compact(r.ticket),
    texts: Object.fromEntries(Object.keys(fields).map((key) => [key, normalize(r[key])])),
  }));
}
function range(filters, today) {
  if (filters.period === 'custom') return [filters.from, filters.to];
  if (filters.period === 'all') return ['', ''];
  const start = new Date(today + 'T00:00:00Z');
  start.setUTCDate(start.getUTCDate() - { today: 0, week: 6, month: 29 }[filters.period]);
  return [start.toISOString().slice(0, 10), today];
}
export function search(rows, query, f, today = operationalDate()) {
  const phrase = normalize(query);
  const words = f.mode === 'exact' ? (phrase ? [phrase] : []) : terms(query);
  const required = f.required.map(normalize).filter(Boolean);
  const excluded = f.excluded.map(normalize).filter(Boolean);
  const [from, to] = range(f, today);
  const company = normalize(f.company),
    cnpj = compact(f.cnpj),
    ticket = compact(f.ticket);
  const matches = [];
  for (const r of rows) {
    if (
      (f.type && r.type !== f.type) ||
      (f.status && r.status !== f.status) ||
      (from && r.day < from) ||
      (to && r.day > to) ||
      (f.categories.length && !f.categories.includes(r.category)) ||
      !r.company.includes(company) ||
      !r.cnpj.includes(cnpj) ||
      !r.ticket.includes(ticket)
    )
      continue;
    const contains = (word) => f.fields.some((k) => r.texts[k].includes(word));
    if (excluded.some(contains) || !required.every(contains)) continue;
    const hits = words.filter(contains);
    if (
      words.length &&
      (!hits.length || (['exact', 'all'].includes(f.mode) && hits.length !== words.length))
    )
      continue;
    // Correspondências completas precedem resultados parciais. A frase junta desempata.
    const exact = phrase && contains(phrase);
    let score = hits.length * 10 + (exact ? 30 : 0);
    let key = f.fields[0],
      best = -1;
    for (const field of f.fields) {
      const text = r.texts[field];
      const weight =
        (phrase && text.includes(phrase) ? 20 : 0) +
        hits.filter((w) => text.includes(w)).length +
        required.filter((w) => text.includes(w)).length;
      if (weight > best) {
        key = field;
        best = weight;
      }
    }
    if (f.mode === 'smart' && hits.length === words.length) score += 10;
    matches.push({ index: r.index, score, key, time: r.time, number: r.number });
  }
  return matches.sort(
    (a, b) =>
      (f.sort === 'relevance' ? b.score - a.score : f.sort === 'number' ? b.number - a.number : 0) ||
      (f.sort === 'old' ? a.time - b.time : b.time - a.time) ||
      b.number - a.number,
  );
}

// Preserva os offsets UTF-16 originais mesmo com acentos decompostos e espaços repetidos.
export function excerpt(raw, query, f) {
  const text = String(raw ?? '')
    .trim()
    .replace(/\s+/g, ' ')
    .normalize('NFC');
  const normalized = fold(text);
  const targets = [
    ...new Set(
      [
        normalize(query),
        ...(f.mode === 'exact' ? [] : terms(query)),
        ...f.required.map(normalize),
      ].filter(Boolean),
    ),
  ];
  const hits = targets.map((t) => normalized.indexOf(t)).filter((i) => i >= 0);
  const center = hits[0] ?? 0;
  const start = Math.max(0, center - 48),
    end = Math.min(text.length, Math.max(start + 175, center + (targets[0]?.length ?? 0)));
  const parts = [];
  if (start) parts.push({ text: '…' });
  for (let i = start; i < end; ) {
    const found = targets.find((t) => normalized.startsWith(t, i));
    const next = i + (found?.length || 1);
    if (!found && parts.length && !parts.at(-1).highlight) parts.at(-1).text += text.slice(i, next);
    else parts.push({ text: text.slice(i, next), highlight: !!found });
    i = next;
  }
  if (end < text.length) parts.push({ text: '…' });
  return parts;
}
