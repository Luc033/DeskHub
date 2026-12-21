const { Invalid, parse, doc, ticket, number } = require('./parse');
const fields = ['clientName','tratativa', 'descricao', 'companyName', 'cnpj', 'ticket'];
const options = {
  mode: ['smart', 'exact', 'any', 'all'],
  sort: ['relevance', 'recent', 'old'],
  period: [
    'all',
    'today',
    'yesterday',
    'week',
    'month',
    'quarter',
    'current',
    'previous',
    'year',
    'custom',
  ],
  reference: ['openedAt', 'closedAt'],
  type: ['', 'phone', 'ticket'],
  status: ['', 'in_progress', 'finalized'],
  cnpjMatch: ['exact', 'partial'],
  ticketMatch: ['exact', 'partial'],
  companyMatch: ['contains', 'exact'],
  descriptionMatch: ['contains', 'exact', 'all'],
};
const validDate = (d) =>
  /^\d{4}-\d\d-\d\d$/.test(d) &&
  !d.startsWith('0000') &&
  Number.isFinite(Date.parse(d)) &&
  new Date(d).toISOString().startsWith(d);
function validate(body) {
  const fail = () => {
    throw new Invalid('Confira os filtros, termos e limites da pesquisa.');
  };
  const object = (v) => v && typeof v === 'object' && !Array.isArray(v);
  if (
    !object(body) ||
    Object.keys(body).some((k) => !['query', 'filters', 'pageSize', 'cursor'].includes(k))
  )
    fail();
  const { query = '', filters = {}, pageSize = 24, cursor = null } = body;
  const string = (v, n) => typeof v === 'string' && v.length <= n && !v.includes('\0');
  if (
    !object(filters) ||
    !string(query, 300) ||
    !Number.isInteger(pageSize) ||
    pageSize < 1 ||
    pageSize > 60 ||
    (cursor !== null && !string(cursor, 180))
  )
    fail();
  const f = {
    fields,
    categories: [],
    required: [],
    excluded: [],
    from: '',
    to: '',
    cnpj: '',
    ticket: '',
    company: '',
    description: '',
    number: '',
    dailyNumber: '',
  };
  for (const [k, list] of Object.entries(options)) f[k] = list[0];
  for (const [k, v] of Object.entries(filters)) {
    if (!Object.hasOwn(f, k)) fail();
    if (Array.isArray(f[k])) {
      if (
        !Array.isArray(v) ||
        v.length > (k === 'categories' ? 50 : 10) ||
        v.some((t) => !string(t, 150) || !t.trim()) ||
        new Set(v).size !== v.length
      )
        fail();
      if (k === 'fields' && v.some((t) => ![...fields, 'notes'].includes(t))) fail();
      f[k] = v;
    } else {
      if (!string(v, 150) || (options[k] && !options[k].includes(v))) fail();
      f[k] = v.trim();
    }
  }
  if ((f.cnpj && !doc(f.cnpj)) || (f.ticket && !ticket(f.ticket)) ||
      ['number', 'dailyNumber'].some((k) => f[k] && !number(f[k])))
    fail();
  if (
    f.period === 'custom' &&
    ((!f.from && !f.to) ||
      (f.from && !validDate(f.from)) ||
      (f.to && !validDate(f.to)) ||
      (f.from && f.to && f.from > f.to))
  )
    throw new Invalid('Informe um período válido.');
  const { groups, negatives } = parse(query, f.mode);
  if (
    !f.fields.length &&
    (f.required.length || f.excluded.length || [...groups.flat(), ...negatives].some((t) => !t.field))
  )
    throw new Invalid('Selecione ao menos um campo para pesquisar o texto geral.');
  return { query: query.trim(), f, groups, negatives, pageSize, cursor };
}
module.exports = validate;
