const {
  Prisma: { sql, join, empty },
} = require('@prisma/client');
const { doc, ticket, fold, synonyms } = require('./parse');
const dailyNumber = require('../dailyNumber');
const cols = {
  clientName: sql`dh_fold(a."clientName")`,
  companyName: sql`s.company`,
  tratativa: sql`s.treatment`,
  notes: sql`s.notes`,
  descricao: sql`s.description`,
  cnpj: sql`s.doc`,
  ticket: sql`s.ticket`,
};
const and = (xs) => (xs.length ? sql`(${join(xs, ' AND ')})` : sql`TRUE`);
const or = (xs) => (xs.length ? sql`(${join(xs, ' OR ')})` : sql`FALSE`);
const contains = (c, v) => sql`${c} LIKE ${'%' + v.replace(/[\\%_]/g, '\\$&') + '%'}`;
function literal(c, v) {
  if (!/\d|^cclasstrib$|^(?:ibs|cbs|icms|nfe|nfce|nfse)$/i.test(v)) return contains(c, v);
  const pattern = v
    .replace(/[.*+?^$`{}()|[\]\\]/g, '\\$&')
    .replace(/[a-z0-9]+/gi, (t) => (/\d/.test(t) || t === v ? '\\m' + t + '\\M' : t));
  return sql`${c} ~ ${pattern}`;
}
function period(f) {
  if (f.period === 'all') return [];
  const day = sql`(now() AT TIME ZONE 'America/Sao_Paulo')::date`;
  const month = sql`date_trunc('month',${day}::timestamp)::date`;
  const ranges = {
    today: [day, day],
    yesterday: [sql`${day}-1`, sql`${day}-1`],
    week: [sql`${day}-6`, day],
    month: [sql`${day}-29`, day],
    quarter: [sql`${day}-89`, day],
    current: [month, sql`(${month}+interval '1 month')::date-1`],
    previous: [sql`(${month}-interval '1 month')::date`, sql`${month}-1`],
    year: [
      sql`date_trunc('year',${day}::timestamp)::date`,
      sql`(date_trunc('year',${day}::timestamp)+interval '1 year')::date-1`,
    ],
    custom: [f.from && sql`${f.from}::date`, f.to && sql`${f.to}::date`],
  };
  const [start, end] = ranges[f.period];
  const c = f.reference === 'closedAt' ? sql`a."closedAt"` : sql`a."openedAt"`;
  return [
    start && sql`${c} >= ((${start})::timestamp AT TIME ZONE 'America/Sao_Paulo' AT TIME ZONE 'UTC')`,
    end && sql`${c} < ((${end}+1)::timestamp AT TIME ZONE 'America/Sao_Paulo' AT TIME ZONE 'UTC')`,
  ].filter(Boolean);
}
function build(user, { f, groups, negatives, query, pageSize }, offset) {
  const where = [sql`a."userId"=${user}`, sql`s.owner_id=${user}`, ...period(f)];
  if (f.type) where.push(sql`a.type=${f.type}`);
  if (f.status) where.push(sql`a.status=${f.status}`);
  if (f.categories.length) where.push(sql`a.category IN (${join(f.categories)})`);
  if (f.number) where.push(sql`a.number=${Number(f.number)}`);
  if (f.dailyNumber) where.push(sql`n."dailyNumber"=${Number(f.dailyNumber)}`);
  if (f.company)
    where.push(
      f.companyMatch === 'exact'
        ? sql`s.company=${fold(f.company)}`
        : contains(cols.companyName, fold(f.company)),
    );
  if (f.description) {
    const v = fold(f.description);
    where.push(
      f.descriptionMatch === 'all'
        ? and(v.split(' ').map((t) => literal(cols.descricao, t)))
        : f.descriptionMatch === 'exact'
          ? literal(cols.descricao, v)
          : contains(cols.descricao, v),
    );
  }
  function identifier(k, v, partial) {
    const value = k === 'cnpj' ? doc(v) : ticket(v),
      c = cols[k],
      len = k === 'cnpj' ? 64 : 128;
    if (!value) return sql`FALSE`;
    if (partial) return contains(c, value);
    return and([
      sql`${c}=${value}`,
      ...(value.length <= len
        ? [k === 'cnpj' ? sql`length(s.doc)<=64` : sql`length(s.ticket)<=128`]
        : []),
    ]);
  }
  for (const k of ['cnpj', 'ticket'])
    if (f[k]) where.push(identifier(k, f[k], f[k + 'Match'] === 'partial'));
  function match({ value, field, quoted }, level = 0) {
    const v = fold(value);
    if (field === 'number') return sql`a.number=${Number(v)}`;
    if (field === 'dailyNumber') return sql`n."dailyNumber"=${Number(v)}`;
    const smart = level > 0 && !quoted && f.mode === 'smart';
    const related =
      smart && level >= 2 ? synonyms.find((pair) => pair.includes(v))?.filter((t) => t !== v) : [];
    return or(
      (field ? [field] : f.fields).map((k) => {
        if (k === 'cnpj' || k === 'ticket') {
          if (!field && k === 'cnpj' && !/\d/.test(v) && doc(v).length !== 14) return sql`FALSE`;
          return identifier(
            k,
            value,
            !field && groups.flat().length === 1 && /^\d{2,13}$/.test(v) && !quoted,
          );
        }
        const c = cols[k];
        const parts = [literal(c, v)];

        if (smart && /^[a-z]{5,}$/.test(v) && !['cclasstrib', 'difal'].includes(v)) {
          parts.push(sql`${c} %> ${v}`);
          if (k !== 'companyName')
            parts.push(
              sql`to_tsvector('portuguese',left(${c},100000)) @@ plainto_tsquery('portuguese',${v})`,
            );
        }
        for (const alt of related || []) parts.push(literal(c, alt));
        return or(parts);
      }),
    );
  }
  for (const value of f.required) where.push(match({ value, quoted: true }));
  for (const term of [...negatives, ...f.excluded.map((value) => ({ value, quoted: true }))])
    where.push(sql`NOT ${match(term)}`);
  const positives = groups.flat();
  function group(g, level) {
    const terms = g.map((t) => match(t, level));
    if (f.mode !== 'any') {
      if (level === 2 && f.mode === 'smart' && g.every((t) => !t.field && !t.quoted)) {
        const phrase = fold(g.map((t) => t.value).join(' '));
        const alt = synonyms.find((pair) => pair.includes(phrase))?.find((v) => v !== phrase);
        if (alt) return or([and(terms), match({ value: alt, quoted: true })]);
      }
      return and(terms);
    }
    const fixed = g.map((t, i) => (t.field || t.quoted ? terms[i] : null)).filter(Boolean);
    const free = terms.filter((t) => !fixed.includes(t));
    return and(free.length ? [...fixed, or(free)] : fixed);
  }
  if (positives.length) where.push(or(groups.map((g) => group(g, 2))));
  const has = (k) => f.fields.includes(k);
  const ranks = [];
  if (positives.length) {
    const simple = positives.every((t) => !t.field) && groups.length === 1 && !negatives.length;
    const raw = positives.map((t) => t.value).join(' ');
    if (simple) {
      if (has('ticket')) ranks.push(sql`WHEN ${identifier('ticket', raw, false)} THEN 90`);
      if (has('cnpj') && doc(raw).length === 14)
        ranks.push(sql`WHEN ${identifier('cnpj', raw, false)} THEN 90`);
      if (has('companyName')) ranks.push(sql`WHEN s.company=${fold(raw)} THEN 80`);
      if (has('descricao')) ranks.push(sql`WHEN ${literal(cols.descricao, fold(raw))} THEN 70`);
      if (has('tratativa')) ranks.push(sql`WHEN ${literal(cols.tratativa, fold(raw))} THEN 60`);
    }
    ranks.push(
      sql`WHEN ${and(positives.map((t) => match(t)))} THEN 50`,
      sql`WHEN ${or(groups.map((g) => group(g, 0)))} THEN 40`,
      sql`WHEN ${or(groups.map((g) => group(g, 1)))} THEN 30`,
    );
  }
  const score = ranks.length ? sql`CASE ${join(ranks, ' ')} ELSE 20 END` : sql`0`;
  const order =
    f.sort === 'old'
      ? sql`"openedAt",number,id`
      : sql`${f.sort === 'relevance' ? sql`score DESC,` : empty}"openedAt" DESC,number DESC,id DESC`;
  return sql`WITH numbered AS (
    SELECT a.id, ${dailyNumber} FROM "Attendance" a WHERE a."userId"=${user}
  ), ranked AS MATERIALIZED (
    SELECT a.id,a."openedAt",a.number,n."dailyNumber",${score} AS score
    FROM "Attendance" a JOIN numbered n ON n.id=a.id JOIN dh_search s ON s.id=a.id WHERE ${and(where)}),
 page AS (SELECT *, row_number() OVER (ORDER BY ${order}) AS pos FROM ranked ORDER BY ${order} LIMIT ${pageSize} OFFSET ${offset})
 SELECT (SELECT count(*)::int FROM ranked) AS total,p.score,p."dailyNumber",a.xmin::text AS revision,a.id,a.type,a.status,a."openedAt",a."closedAt",a.number,a.category,a."clientName",a.descricao,a."companyName",a.cnpj,a.ticket,a.tratativa,${has('notes') || positives.some((t) => t.field === 'notes') ? sql`a.notes` : sql`NULL::text`} AS notes
 FROM (SELECT 1) seed LEFT JOIN page p ON TRUE LEFT JOIN "Attendance" a ON p.id=a.id ORDER BY p.pos`;
}
module.exports = build;
