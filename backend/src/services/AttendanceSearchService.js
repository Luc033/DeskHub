const { createHmac } = require('node:crypto');
const prisma = require('../lib/prisma');
const validate = require('../lib/attendance-search/validate');
const build = require('../lib/attendance-search/query');
const { Invalid, fold, synonyms, doc, ticket } = require('../lib/attendance-search/parse');

function snippet(row, { groups, f, query }) {
  const terms = groups.flat();
  const targets = [
    ...[
      { field: 'cnpj', value: f.cnpj },
      { field: 'ticket', value: f.ticket },
      { field: 'companyName', value: f.company },
      { field: 'descricao', value: f.description },
    ].filter((t) => t.value),
    ...terms,
    ...f.required.map((value) => ({ value })),
  ];
  if (terms.length && terms.every((t) => !t.field))
    targets.unshift({ value: query.replaceAll('"', '') });
  if (row.score === 20)
    for (const t of [...targets])
      for (const value of synonyms.find((pair) => pair.includes(fold(t.value))) || [])
        targets.push({ ...t, value });
  const order = ['clientName','ticket', 'cnpj', 'companyName', 'descricao', 'tratativa', 'notes'];
  for (const { field, value } of targets) {
    for (const k of field ? [field] : order.filter((k) => f.fields.includes(k))) {
      if (!row[k] || typeof row[k] !== 'string') continue;
      const text = row[k].normalize('NFC').trim().replace(/\s+/g, ' ');
      let v = fold(value),
        i = fold(text).indexOf(v);
      if (k === 'cnpj' || k === 'ticket') {
        const clean = k === 'cnpj' ? doc : ticket;
        if (!clean(value) || !clean(text).includes(clean(value))) continue;
        i = 0;
        v = text;
      }
      if (i < 0) continue;
      const start = Math.max(0, i - 50),
        end = Math.min(text.length, i + v.length + 95);
      const parts = [
        { text: (start ? '…' : '') + text.slice(start, i) },
        { text: text.slice(i, i + v.length), highlight: true },
        { text: text.slice(i + v.length, end) + (end < text.length ? '…' : '') },
      ];
      return { field: k, parts };
    }
  }
  if (row.score === 30) {
    for (const t of terms)
      for (const k of t.field ? [t.field] : f.fields) {
        if (!row[k] || typeof row[k] !== 'string' || ['ticket', 'cnpj'].includes(k)) continue;
        const text = row[k],
          v = fold(t.value);
        for (const m of text.matchAll(/\p{L}+/gu)) {
          const word = fold(m[0]);
          if (
            word.length >= 4 &&
            word !== v &&
            [...v].filter((_, i) => word.includes(v.slice(i, i + 3))).length >= v.length * 0.5
          )
            return {
              field: k,
              parts: [
                { text: text.slice(Math.max(0, m.index - 40), m.index) },
                { text: m[0], highlight: true },
                { text: text.slice(m.index + m[0].length, m.index + m[0].length + 85) },
              ],
            };
        }
      }
  }
  return null;
}
async function search(user, body) {
  const data = validate(body);
  const { cursor, pageSize, query, f } = data;
  const sign = (n) =>
    n +
    '.' +
    createHmac('sha256', process.env.JWT_SECRET)
      .update(JSON.stringify([user, query, f, pageSize, n]))
      .digest('base64url');
  const offset = cursor === null ? 0 : Number(cursor.split('.')[0]);
  if (!Number.isSafeInteger(offset) || offset < 0 || (cursor !== null && cursor !== sign(offset)))
    throw new Invalid('Página inválida. Reinicie a pesquisa.');
  const rows = await prisma.$transaction(
    async (tx) => {
      await tx.$executeRaw`SET LOCAL statement_timeout='12s'`;
      await tx.$executeRaw`SET LOCAL pg_trgm.word_similarity_threshold=0.62`;
      return tx.$queryRaw(build(user, data, offset));
    },
    { timeout: 14000 },
  );
  const total = rows[0].total;
  const items = rows
    .filter((r) => r.id)
    .map((r) => {
      const { total, score, tratativa, notes, ...metadata } = r;
      return {
        ...metadata,
        descricao: metadata.descricao?.slice(0, 350),
        match: snippet(r, data),
        approximate: score === 30,
        synonym: score === 20,
      };
    });
  const next = offset + items.length;
  return { items, total, hasMore: next < total, nextCursor: next < total ? sign(next) : null };
}
module.exports = search;
