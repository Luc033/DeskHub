// Keep this module identical to backend/src/lib/engine.mjs (contract test).
export const limits = Object.freeze({
  nodes: 50,
  steps: 100,
  depth: 10,
  active: 30000,
  total: 120000,
  delay: 60000,
  hub: 5000,
  backend: 10000,
  external: 15000,
  perUser: 3,
  reads: 4,
  queries: 20,
  bytes: 2 * 1024 * 1024,
  retries: 0,
  slice: 8,
  failures: 3,
  window: 60000,
  samples: 100,
  acquisition: 1000,
  lock: 500,
  statement: 3000,
});
export const fields = {
  clientName: 'Nome do cliente',
  descricao: 'Descrição',
  cnpj: 'CNPJ',
  ticket: 'Ticket',
  tratativa: 'Tratativa final',
  notes: 'Anotações internas',
};
export const native = ['cliente', 'cnpj', 'ticket', 'data', 'hora', 'usuario'];
export const triggers = {
  manual: 'Execução manual',
  shortcut: 'Atalho de descrição',
  create: 'Novo atendimento',
  confirm: 'Campo confirmado',
  lookup: 'Consulta cadastral concluída',
};
export const modes = {
  fill: 'Preencher se vazio',
  set: 'Substituir conteúdo',
  before: 'Inserir no início',
  after: 'Inserir no final',
  cursor: 'Inserir no cursor',
  selection: 'Substituir seleção',
  replace: 'Localizar e substituir',
  model: 'Restaurar modelo',
  focus: 'Focar',
  start: 'Cursor no início',
  end: 'Cursor no fim',
  all: 'Selecionar tudo',
  select: 'Selecionar texto',
};
export const operators = {
  empty: 'Vazio',
  filled: 'Preenchido',
  eq: 'Igual',
  ne: 'Diferente',
  contains: 'Contém',
  not: 'Não contém',
  starts: 'Começa com',
  ends: 'Termina com',
  valid: 'CNPJ válido',
  original: 'Igual ao modelo',
  manual: 'Com edição manual',
  range: 'Horário local',
  day: 'Dia da semana local (0–6)',
};
export const focuses = ['focus', 'start', 'end', 'all', 'select'];
export const editors = ['tratativa', 'notes'];
const own = (obj, k) => Object.hasOwn(obj, k);
export const nameOK = (s) =>
  typeof s === 'string' &&
  /^[a-z][a-z0-9_]{0,47}$/.test(s) &&
  !['constructor', 'prototype'].includes(s);
export const idOK = (s) =>
  typeof s === 'string' &&
  /^[a-zA-Z0-9-]{1,64}$/.test(s) &&
  !['constructor', 'prototype', 'toString'].includes(s);
export function ensure(ok, message = 'Configuração inválida') {
  if (!ok) throw Error(message);
}
function appendText(left, right) {
  ensure(left.length + String(right ?? '').length <= 100000, 'Saída excede 100 mil caracteres.');
  return left + (right ?? '');
}
export function bounded(value) {
  const s = String(value ?? '');
  ensure(s.length <= 100000, 'Saída excede 100 mil caracteres.');
  return s;
}
export const clock = (d) =>
  String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0');
export const within = (t, a, b) => (a < b ? t >= a && t < b : t >= a || t < b);
const time = (t) => /^([01]\d|2[0-3]):[0-5]\d$/.test(t);
export function validateVariables(vars) {
  ensure(Array.isArray(vars) && vars.length <= 100, 'Limite de 100 variáveis.');
  const names = new Set(native),
    ids = new Set();
  for (const v of vars) {
    ensure(typeof v.description === 'string' || v.description == null);
    for (const value of [v.value, v.other, v.target])
      ensure(value == null || ['string', 'number', 'boolean'].includes(typeof value));
    if (v.kind === 'compose')
      ensure(
        Array.isArray(v.parts) &&
          v.parts.every((p) =>
            p.kind === 'text' ? typeof p.text === 'string' : p.kind === 'variable' && idOK(p.ref),
          ),
        'Revise a composição.',
      );

    ensure(
      nameOK(v.name) &&
        !names.has(v.name) &&
        idOK(v.id) &&
        !ids.has(v.id) &&
        !native.includes(v.id),
      'Nome inválido, reservado ou duplicado.',
    );
    names.add(v.name);
    ids.add(v.id);
    ensure(
      ['fixed', 'field', 'compose', 'if', 'hours', 'transform', 'slot'].includes(v.kind) &&
        typeof v.label === 'string' &&
        v.label.trim() &&
        v.label.length <= 80,
      'Informe nome amigável e tipo.',
    );
    if (['field', 'if'].includes(v.kind)) ensure(own(fields, v.field), 'Selecione um campo.');
    if (v.kind === 'if')
      ensure(['filled', 'empty', 'eq', 'contains'].includes(v.op), 'Selecione uma condição.');
    if (v.kind === 'transform') ensure(idOK(v.ref), 'Escolha a variável de origem.');
    if (v.kind === 'transform')
      ensure(['upper', 'lower', 'first', 'trim'].includes(v.op), 'Escolha a transformação.');
    if (v.kind === 'hours') {
      const ranges = [];
      ensure(v.ranges?.length > 0 && v.ranges.length <= 48, 'Defina as faixas de horário.');
      for (const { from, to, value } of v.ranges) {
        ensure(value == null || typeof value === 'string');
        ensure(time(from) && time(to) && from !== to, 'Revise os horários de início e fim.');
        ensure(
          !ranges.some((r) => within(from, r.from, r.to) || within(r.from, from, to)),
          'Faixas sobrepostas em ' + v.name,
        );
        ranges.push({ from, to });
      }
    }
  }
  const depths = new Map();
  function depth(id, path = []) {
    if (native.includes(id)) return 0;
    ensure(
      !path.includes(id) && path.length < limits.depth,
      'Ciclo ou profundidade excessiva em ' + path.join(' → '),
    );
    if (depths.has(id)) return depths.get(id);
    const v = vars.find((x) => x.id === id);
    ensure(v, 'Referência de variável ausente.');
    const refs = v.kind === 'compose' ? v.parts : v.kind === 'transform' ? [{ ref: v.ref }] : [];
    ensure(Array.isArray(refs) && refs.length <= 40, 'Revise a composição.');
    const d =
      1 +
      Math.max(
        0,
        ...refs.filter((x) => x.ref !== undefined).map((x) => depth(x.ref, [...path, id])),
      );
    ensure(d <= limits.depth, 'Limite de dez níveis em ' + v.name);
    depths.set(id, d);
    return d;
  }
  for (const id of ids) depth(id);
}
export function checkSpans(text, spans = []) {
  let end = 0;
  ensure(Array.isArray(spans) && spans.length <= 300, 'Limite de 300 vínculos.');
  for (const s of spans) {
    ensure(
      idOK(s.id) &&
        (s.freezeFlow === undefined || idOK(s.freezeFlow)) &&
        Number.isInteger(s.from) &&
        Number.isInteger(s.to) &&
        s.from >= end &&
        s.to <= text.length &&
        s.to > s.from &&
        /^\{\{[a-z][a-z0-9_]{0,47}\}\}$/.test(s.token) &&
        text.slice(s.from, s.to) === s.token,
      'Vínculo fora do texto.',
    );
    end = s.to;
  }
  return spans;
}
export function shiftSpans(spans, from, to, len, extra = []) {
  const shift = (s, n) => ({ ...s, from: s.from + n, to: s.to + n });
  return [
    ...spans.filter((s) => s.to <= from),
    ...extra.map((s) => shift(s, from)),
    ...spans.filter((s) => s.from >= to).map((s) => shift(s, len - to + from)),
  ];
}
export function resolve(text, spans = [], values, from = 0, to = text.length) {
  let out = '',
    i = from;
  for (const s of spans)
    if (s.from >= from && s.to <= to) {
      out = appendText(
        appendText(out, text.slice(i, s.from)),
        own(values, s.id) ? values[s.id] : '',
      );
      i = s.to;
    }
  return spans.length ? appendText(out, text.slice(i, to)) : text.slice(from, to);
}
export const compare = (a, op, b = '') =>
  ({
    filled: !!a.trim(),
    empty: !a.trim(),
    eq: a === b,
    ne: a !== b,
    contains: a.includes(b),
    not: !a.includes(b),
    starts: a.startsWith(b),
    ends: a.endsWith(b),
  })[op];
// A presença de uma publicação vazia é diferente de um vínculo ainda pendente.
// O servidor também usa esta verificação para as referências entre publicações salvas.
export function pendingBindings(entries, vars = []) {
  const refs = new Map(), pending = new Set(), depth = new Map(), active = new Set();
  for (const v of vars) {
    if (v.kind === 'slot') pending.add(v.id);
    if (v.kind === 'compose') refs.set(v.id, v.parts.map((p) => p.ref).filter(Boolean));
    if (v.kind === 'transform') refs.set(v.id, [v.ref]);
  }
  for (const v of entries) {
    pending.delete(v.id);
    refs.set(v.id, v.spans.map((s) => s.id));
  }
  function visit(id) {
    if (depth.has(id)) return depth.get(id);
    if (!refs.has(id)) return native.includes(id) ? 0 : 1;
    ensure(!active.has(id), 'Ciclo de vínculo entre variáveis.');
    ensure(active.size < limits.depth, 'Profundidade excessiva.');
    active.add(id);
    let d = 1;
    for (const ref of refs.get(id)) {
      d = Math.max(d, 1 + visit(ref));
      if (pending.has(ref)) pending.add(id);
    }
    ensure(d <= limits.depth, 'Profundidade excessiva.');
    active.delete(id);
    depth.set(id, d);
    return d;
  }
  for (const id of refs.keys()) visit(id);
  return pending;
}

export function valuesFor(form, meta, vars = [], now = new Date()) {
  if (meta.snapshot) return meta.snapshot.values;
  if (meta.dynamic?.values?.length) pendingBindings(meta.dynamic.values, vars);
  const opened = new Date(meta.opened);
  const zone = { timeZone: meta.zone || 'America/Sao_Paulo' };
  const vals = Object.assign(Object.create(null), {
    cliente: form.clientName || '',
    cnpj: (form.cnpj || '')
      .replace(/[^a-z0-9]/gi, '')
      .toUpperCase()
      .replace(/^(.{2})(.{3})(.{3})(.{4})(.{2})$/, '$1.$2.$3/$4-$5'),
    ticket: (form.ticket || '').replace(/^[#\s]+/, '').replace(/^(.+)$/, '#$1'),
    usuario: meta.agent || '',
    data: opened.toLocaleDateString('pt-BR', zone),
    hora: opened.toLocaleTimeString('pt-BR', {
      ...zone,
      hour: '2-digit',
      minute: '2-digit',
      hourCycle: 'h23',
    }),
  });
  let budget = 300000;
  function get(id, depth = 0) {
    if (own(vals, id)) return vals[id];
    ensure(depth < limits.depth, 'Profundidade excessiva.');
    const v = vars.find((x) => x.id === id);
    if (!v) return '';
    let s = v.value;
    if (v.kind === 'slot') {
      const d = meta.dynamic;
      const entry = d?.values?.find((x) => x.id === id);
      s = '';
      if (entry && (!d.field || form[d.field] === d.source)) {
        const nested = Object.create(null);
        for (const span of entry.spans) nested[span.id] = get(span.id, depth + 1);
        s = resolve(entry.text, entry.spans, nested);
      }
    }
    if (v.kind === 'field') s = form[v.field] ?? '';
    if (v.kind === 'compose')
      s = v.parts.reduce(
        (a, p) => appendText(a, p.ref ? get(p.ref, depth + 1) : (p.text ?? '')),
        '',
      );
    if (v.kind === 'hours')
      s = v.ranges.find((r) => within(clock(now), r.from, r.to))?.value ?? v.value;
    if (v.kind === 'if') s = compare(form[v.field] || '', v.op, v.target) ? v.value : v.other;
    if (v.kind === 'transform') {
      const a = get(v.ref, depth + 1).trim();
      s =
        v.op === 'first'
          ? a.split(/\s/)[0]
          : v.op === 'upper'
            ? a.toUpperCase()
            : v.op === 'lower'
              ? a.toLowerCase()
              : a;
    }
    vals[id] = bounded(s);
    budget -= vals[id].length;
    ensure(budget >= 0, 'Saída total excessiva.');
    return vals[id];
  }
  for (const v of vars) get(v.id);
  return vals;
}
export const units = { ms: 'Milissegundos', s: 'Segundos', min: 'Minutos' };
export function delayMs({ duration, unit }) {
  if (typeof duration !== 'number' || typeof unit !== 'string' || !Object.hasOwn(units, unit))
    return 0;
  const value = duration * { ms: 1, s: 1000, min: 60000 }[unit];
  const ms = Math.round(value);
  return ms >= 1 && ms <= limits.delay && Math.abs(value - ms) < 1e-9 ? ms : 0;
}
export const dataKinds = {
  delay: 'Aguardar',
  await: 'Confirmar alteração',
  extract: 'Extrair informação',
  transform: 'Transformar',
  assign: 'Definir variável',
  lookup: 'Consultar Hub',
  switch: 'Múltiplos casos',
  stop: 'Interromper',
};
export const maxHubResults = 8;
export function hubProperties(entity) {
  const label = { Mensagem: 'Conteúdo', Rota: 'Conteúdo', Emoji: 'Emoji', Link: 'URL' }[entity];
  return {
    value: label || 'Valor',
    title: entity === 'Emoji' ? 'Nome' : 'Título',
    ...(entity === 'Mensagem' ? { topic: 'Categoria' } : {}),
    registered: 'Comando cadastrado',
    command: 'Comando utilizado',
    item: 'ID do item',
    found: 'Encontrado',
  };
}
// Single-output definitions stay untouched until the user edits their results.
export function hubResults(n) {
  return (
    n.results ?? [
      {
        id: 'primary',
        property: 'value',
        name: n.name,
        slot: n.slot,
        optional: n.optional,
        fallback: n.fallback,
      },
    ]
  );
}
export function outputChoices(n) {
  const base = { value: 'Valor', found: 'Encontrado (true / false)' };
  if (n.kind !== 'lookup') return base;
  return {
    ...hubProperties(n.entity),
    ...base,
    ...Object.fromEntries(
      (n.results || []).map((r) => [
        'result:' + r.id,
        r.name + ' · ' + (hubProperties(n.entity)[r.property] || 'Inválida'),
      ]),
    ),
  };
}
export const produces = (n) => ['extract', 'transform', 'assign', 'lookup'].includes(n?.kind);
export const destinations = (n) => [
  n.next,
  ...(n.kind === 'if' ? [n.no] : n.kind === 'switch' ? n.cases.map((c) => c.to) : []),
];
// Confirmation starts another event. A result must exist on every path to its consumer.
function reachesWithout(flow, target, skip) {
  const nodes = new Map(flow.nodes.map((n) => [n.id, n]));
  const seen = new Set();
  const todo = [flow.first, ...flow.nodes.filter((n) => n.kind === 'await').map((n) => n.next)];
  while (todo.length) {
    const id = todo.pop(),
      n = nodes.get(id);
    if (!n || seen.has(id)) continue;
    if (id === target) return true;
    seen.add(id);
    if (n.kind !== 'await' && !skip?.(n)) todo.push(...destinations(n));
  }
  return false;
}

export function prior(flow, target) {
  return reachesWithout(flow, target)
    ? flow.nodes.filter(
        (n) => produces(n) && n.id !== target && !reachesWithout(flow, target, (p) => p === n),
      )
    : [];
}
function inspectData(flow, lib, fail) {
  const slots = new Set(),
    names = new Set(),
    waits = flow.nodes.filter((n) => n.kind === 'await');
  if (waits.length > 1) fail('root', 'Mantenha uma confirmação vinculada por fluxo.');
  const after = new Set(),
    todo = waits.map((n) => n.next);
  while (todo.length) {
    const id = todo.pop(),
      node = flow.nodes.find((x) => x.id === id);
    if (!node || after.has(node.id)) continue;
    after.add(node.id);
    todo.push(...destinations(node));
  }
  for (const n of flow.nodes) {
    const bad = (m) => fail(n.id, m);
    if (n.kind === 'delay' && !delayMs(n)) bad('Escolha de 1 a 60.000 milissegundos inteiros.');
    if (
      after.has(n.id) &&
      n.kind === 'action' &&
      (focuses.includes(n.mode) || n.field === waits[0].field)
    )
      bad('A confirmação deve preservar o foco e o campo de origem.');
    if (
      n.kind === 'await' &&
      (!Object.keys(fields).slice(0, 4).includes(n.field) || n.next === 'end')
    )
      bad('Escolha o campo e adicione uma etapa após a confirmação.');
    if (n.kind === 'await' && flow.trigger === 'confirm')
      bad('Use um gatilho inicial diferente da confirmação.');
    if (n.kind === 'stop' && n.next !== 'end') bad('A interrupção precisa concluir o caminho.');
    if (n.kind === 'if') {
      for (const r of n.rules || []) {
        if (
          (r.left || r.right) &&
          !['eq', 'ne', 'contains', 'not', 'starts', 'ends', 'empty', 'filled'].includes(r.op)
        )
          bad('Operador incompatível com a origem.');
      }
    }
    if (produces(n)) {
      const outputs = n.kind === 'lookup' ? hubResults(n) : [n];
      if (!Array.isArray(outputs) || !outputs.length || outputs.length > maxHubResults) {
        bad('Configure de 1 a 8 resultados.');
        continue;
      }
      const ids = new Set(), blockSlots = new Set();
      for (const r of outputs) {
        if (n.kind === 'lookup') {
          if (!r || !idOK(r.id) || ids.has(r.id)) {
            bad('Identificador de resultado inválido ou repetido.');
            continue;
          }
          ids.add(r.id);
          if (!own(hubProperties(n.entity), r.property))
            bad('Propriedade incompatível com o catálogo.');
          if (r.fallback && r.property === 'found')
            bad('Encontrado é booleano e não aceita texto alternativo.');
        }
        if (n.parts?.some((p) => p.kind === 'field' && p.ref === n.field && r.slot))
          bad('Não use um resultado como a própria origem.');
        if (!nameOK(r.name) || names.has(r.name) || native.includes(r.name))
          bad('Use um nome de saída único em minúsculas.');
        names.add(r.name);
        if (r.slot) {
          if (!lib.vars.some((v) => v.kind === 'slot' && v.id === r.slot))
            bad('Vínculo indisponível. Escolha uma variável de saída.');
          if (blockSlots.has(r.slot)) bad('Escrita duplicada no mesmo bloco. Escolha destinos diferentes.');
          blockSlots.add(r.slot);
          slots.add(r.slot);
          if (waits.length && !after.has(n.id)) bad('Publique vínculos depois da confirmação.');
        }
      }
      if (slots.size > 50) bad('Limite de 50 vínculos por atendimento.');
    }
    if (n.kind === 'extract') {
      if (
        !['word', 'digits', 'slice', 'before', 'after', 'between', 'numberBetween'].includes(
          n.method,
        )
      )
        bad('Método inválido.');
      if (!Number.isInteger(n.index) || n.index < 1 || n.index > 100000)
        bad('Informe uma posição positiva.');
      if (n.method === 'slice' && (!Number.isInteger(n.count) || n.count < 1 || n.count > 100000))
        bad('Informe o tamanho.');
      if (['before', 'after', 'between', 'numberBetween'].includes(n.method) && !n.left)
        bad('Informe o delimitador inicial.');
      if (['between', 'numberBetween'].includes(n.method) && !n.right)
        bad('Informe o delimitador final.');
    }
    if (
      n.kind === 'transform' &&
      (!['join', 'upper', 'lower', 'digits', 'first', 'trim', 'replace'].includes(n.method) ||
        (n.method === 'replace' && !n.left))
    )
      bad('Revise a transformação.');
    if (n.kind === 'lookup') {
      if (!['Mensagem', 'Rota', 'Emoji', 'Link'].includes(n.entity)) bad('Escolha o catálogo.');
      if (n.byId && !lib.hub.some((h) => h.kind === n.entity && h.id === n.ref))
        bad('Referência excluída ou indisponível no Hub.');
    }
    if (n.kind === 'switch') {
      const keys = n.cases.map((c) => c.value.trim().toLowerCase());
      if (
        !keys.length ||
        keys.includes('') ||
        new Set(keys).size !== keys.length ||
        keys.length > 20
      )
        bad('Informe de 1 a 20 casos distintos.');
      if (n.cases.some((c) => c.to !== 'end' && !flow.nodes.some((x) => x.id === c.to)))
        bad('Destino de caso inválido.');
    }
    const parts = [
      ...(n.parts || []),
      ...(n.rules || []).flatMap((r) => [r.left, r.right].filter(Boolean)),
    ];
    if ((produces(n) || n.kind === 'switch') && !(n.kind === 'lookup' && n.byId) && !parts.length)
      bad('Configure a entrada.');
    const available = parts.some((p) => p.kind === 'output') ? prior(flow, n.id) : [];
    for (const p of parts) {
      if (p.kind === 'output') {
        const src = available.find((x) => x.id === p.ref);
        if (!src || !own(outputChoices(src), p.port || 'value'))
          bad(
            'Saída indisponível em um dos caminhos desta etapa. Revise ' +
              (n.name || n.field || dataKinds[n.kind] || n.id) +
              '.',
          );
      } else if (p.kind === 'field' && !own(fields, p.ref)) bad('Campo de origem inválido.');
      else if (p.kind === 'variable' && !catalog(lib.vars).some((v) => v.id === p.ref))
        bad('Variável indisponível.');
      else if (p.kind === 'hub' && !lib.hub.some((h) => h.id === p.ref))
        bad('Referência excluída ou indisponível no Hub.');
      else if (!['text', 'field', 'variable', 'hub', 'model'].includes(p.kind))
        bad('Origem inválida.');
    }
  }
  const depends = (id, available, seen = new Set()) => {
    if (slots.has(id)) return !available.has(id);
    if (seen.has(id)) return false;
    seen.add(id);
    const v = lib.vars.find((x) => x.id === id);
    return v?.kind === 'compose'
      ? v.parts.some((p) => p.ref && depends(p.ref, available, seen))
      : v?.kind === 'transform' && depends(v.ref, available, seen);
  };
  for (const n of flow.nodes) {
    if (!produces(n) || !n.parts?.some((p) => p.kind === 'variable')) continue;
    // Different branches may publish the same slot without sharing a single producer.
    const available = new Set();
    for (const id of slots) {
      const writes = (src) => {
        if (src.kind !== 'lookup') return produces(src) && src.slot === id;
        const outputs = hubResults(src);
        return Array.isArray(outputs) && outputs.some((r) => r?.slot === id);
      };
      if (!reachesWithout(flow, n.id, writes)) available.add(id);
    }
    if (n.parts.some((p) => p.kind === 'variable' && depends(p.ref, available)))
      fail(n.id, 'Ciclo de vínculo. Use uma variável já publicada ou a saída do bloco anterior.');
  }
}
export function validate(flow, lib) {
  const issues = [];
  const fail = (node, message, field = '') => issues.push({ node, message, field });
  const { nodes = [], trigger } = flow;
  if (nodes.length > limits.nodes) return [{ node: 'root', message: 'Limite de 50 blocos.' }];
  if (flow.autoUpdateVariables !== undefined && typeof flow.autoUpdateVariables !== 'boolean')
    fail('root', 'Configuração de atualização de variáveis inválida.');
  inspectData(flow, lib, fail);
  const ids = new Map(nodes.map((n) => [n.id, n]));
  const variable = (k) => native.includes(k) || lib.vars.some((v) => v.id === k);
  if (
    !flow.name?.trim() ||
    !own(triggers, trigger) ||
    !['both', 'phone', 'ticket'].includes(flow.type) ||
    !Number.isInteger(flow.order) ||
    flow.order < 0 ||
    flow.order > 999
  )
    fail('root', 'Informe nome, tipo, gatilho e ordem (0–999).');
  if (
    trigger === 'shortcut' &&
    lib.flows?.some(
      (row) =>
        row.draft.id !== flow.id &&
        [row.draft, row.live].some(
          (f) => f?.trigger === 'shortcut' && f.shortcut === flow.shortcut,
        ),
    )
  )
    fail('root', 'Este atalho já tem automação. Escolha outro.');
  if (nodes.some((n) => n.kind === 'await') && flow.once)
    fail('root', 'Desmarque execução única para usar a confirmação vinculada.');
  if (trigger === 'confirm' && !Object.keys(fields).slice(0, 4).includes(flow.field))
    fail('root', 'Selecione um campo curto.');
  if (
    trigger === 'shortcut' &&
    !lib.presets.some(
      (p) =>
        p.id === flow.shortcut &&
        p.active &&
        (flow.type === 'both' || p.type === 'both' || p.type === flow.type),
    )
  )
    fail('root', 'Selecione um atalho compatível.');
  if (!nodes.length || ids.size !== nodes.length || !ids.has(flow.first))
    fail('root', 'Escolha a primeira etapa. Limite de 50 blocos.');
  const seen = new Set(),
    stack = new Set();
  function walk(id, focus) {
    if (id === 'end') return;
    const n = ids.get(id);
    if (!n) return;
    if (stack.has(id)) return fail(id, 'Ciclo detectado. Corrija a conexão.', 'next');
    const key = id + ':' + focus;
    if (seen.has(key)) return;
    seen.add(key);
    stack.add(id);
    if (focus && focuses.includes(n.mode)) fail(id, 'Mantenha um foco por caminho.');
    walk(n.next, n.kind === 'await' ? false : focus || focuses.includes(n.mode));
    if (n.kind === 'switch') for (const c of n.cases) walk(c.to, focus);
    if (n.kind === 'if') walk(n.no, focus);
    stack.delete(id);
  }
  walk(flow.first, false);
  for (const n of nodes) {
    const bad = (msg, field) => fail(n.id, msg, field);
    if (!seen.has(n.id + ':true') && !seen.has(n.id + ':false'))
      bad('Bloco desconectado. Revise o início ou os ramos.');
    for (const edge of n.kind === 'if' ? ['next', 'no'] : ['next'])
      if (n[edge] !== 'end' && !ids.has(n[edge])) bad('Conexão inválida.', edge);
    if (n.kind === 'if') {
      if (!n.rules?.length || !['all', 'any'].includes(n.group)) bad('Configure as condições.');
      for (const r of n.rules || []) {
        if (
          r.field === 'type' &&
          (!['eq', 'ne'].includes(r.op) || !['phone', 'ticket'].includes(r.value))
        )
          bad('Escolha ligação ou ticket.');
        if (
          (r.field === 'time') !== ['day', 'range'].includes(r.op) ||
          (r.op === 'day' && !/^[0-6]$/.test(r.value))
        )
          bad('Revise a condição de horário ou dia.');
        if (
          ['eq', 'ne', 'contains', 'not', 'starts', 'ends'].includes(r.op) &&
          typeof r.value !== 'string'
        )
          bad('Informe o valor de comparação.');
        if (
          !own(operators, r.op) ||
          (!own(fields, r.field) &&
            !['type', 'time'].includes(r.field) &&
            !variable(r.field?.replace(/^var:/, '')))
        )
          bad('Condição ou variável ausente.');
        if (r.op === 'range' && (!time(r.from) || !time(r.to) || r.from === r.to))
          bad('Faixa inválida.');
        if (
          (['manual', 'original'].includes(r.op) && !editors.includes(r.field)) ||
          (r.op === 'valid' && r.field !== 'cnpj')
        )
          bad('Operador incompatível.');
      }
      continue;
    }
    if (own(dataKinds, n.kind)) continue;
    if (n.kind !== 'action' || !own(fields, n.field) || !own(modes, n.mode))
      bad('Campo ou ação inválida.');
    if (
      n.field === 'clientName' &&
      !focuses.includes(n.mode) &&
      !['fill', 'set', 'replace'].includes(n.mode)
    )
      bad('Modo incompatível com o nome.');
    if (focuses.includes(n.mode) && !['manual', 'shortcut'].includes(trigger))
      bad('Este gatilho preserva o foco.');
    if (
      ['select', 'replace'].includes(n.mode) &&
      (!n.target ||
        (!['first', 'last'].includes(n.occurrence) &&
          !(Number.isInteger(n.occurrence) && n.occurrence > 0)))
    )
      bad('Informe o texto alvo e a ocorrência.', 'target');
    if (n.mode === 'model' && !editors.includes(n.field)) bad('Modelo exclusivo dos editores.');
    if (
      ['ticket', 'cnpj'].includes(n.field) &&
      !focuses.includes(n.mode) &&
      (!['set', 'fill'].includes(n.mode) ||
        n.parts.length !== 1 ||
        !['text', 'variable', 'field', 'output'].includes(n.parts[0].kind))
    )
      bad('Use um único valor compatível com ' + fields[n.field]);
    if (!focuses.includes(n.mode) && n.mode !== 'model') {
      if (!n.parts.length || n.parts.every((p) => p.kind === 'text' && !p.text))
        bad('Adicione conteúdo.');
      for (const p of n.parts) {
        if (p.kind === 'text' && n.field === 'ticket' && p.text && !/^#?\d+$/.test(p.text))
          bad('Ticket inválido. Use dígitos.');
        if (
          p.kind === 'text' &&
          n.field === 'cnpj' &&
          p.text &&
          !/^[a-z0-9]{12}\d{2}$/i.test(p.text.replace(/[./-]/g, ''))
        )
          bad('O CNPJ deve ter 14 caracteres.');
        if (p.kind === 'text' && typeof p.text !== 'string') bad('Texto inválido.');
        if (p.kind === 'model' && !editors.includes(n.field)) bad('Modelo exclusivo de editor.');
        if (p.kind === 'variable' && !variable(p.ref)) bad('Variável ausente. Escolha outra.');
        if (p.kind === 'hub' && !lib.hub.some((x) => x.id === p.ref))
          bad('Item do Hub indisponível. Escolha outro.');
        if (!['text', 'variable', 'hub', 'model', 'field', 'output'].includes(p.kind))
          bad('Origem inválida.');
      }
    }
  }
  return issues;
}

export function validateGroup(flows) {
  for (const f of flows)
    for (const g of flows) {
      if (
        g === f ||
        f.trigger !== g.trigger ||
        f.trigger === 'manual' ||
        (f.type !== g.type && ![f.type, g.type].includes('both'))
      )
        continue;
      if (f.trigger === 'confirm' && f.field !== g.field) continue;
      if (f.trigger === 'shortcut')
        ensure(f.shortcut !== g.shortcut, 'Atalho já vinculado a ' + g.name);
      else ensure(f.order !== g.order, 'Diferencie a ordem de ' + f.name + ' e ' + g.name);
    }
}
export function binding(lib, id, text) {
  const saved = lib.bindings?.[id];
  return saved?.text === text ? saved.spans : [];
}
export const catalog = (vars) => [...native.map((id) => ({ id, name: id, label: id })), ...vars];
export const tokenFor = (v) => '{{' + v.name + '}}';
export function link(v, from = 0) {
  const token = tokenFor(v);
  return { id: v.id, token, from, to: from + token.length };
}
