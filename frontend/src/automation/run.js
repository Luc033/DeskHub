import {
  limits,
  hubResults,
  hubProperties,
  delayMs,
  produces,
  checkSpans,
  shiftSpans,
  resolve,
  compare,
  clock,
  within,
  valuesFor,
  pendingBindings,
  validate,
  ensure,
  fields,
  modes,
  operators,
  editors,
  focuses,
  link,
  catalog,
  binding,
  bounded,
  validateGroup,
} from './engine.js';
import { Budget, pause } from './budget.js';
import { createLookup, extract, transform, readPort } from './dataflow.ts';
import { isValidCNPJ, maskCNPJ } from '../lib/cnpj.js';

export const readMeta = (form) => (form.automationMeta ? JSON.parse(form.automationMeta) : {});
export const withMeta = (form, meta) => ({ ...form, automationMeta: JSON.stringify(meta) });
export const contextFor = (agent, opened) => ({
  version: 1,
  agent,
  opened: opened || new Date().toISOString(),
  zone: opened ? 'America/Sao_Paulo' : Intl.DateTimeFormat().resolvedOptions().timeZone,
  ran: [],
  tratativa: [],
  notes: [],
});
export function snapshot(form, values) {
  const m = readMeta(form);
  const frozen = { values: {} };
  for (const key of editors) {
    for (const { id } of m[key] || []) frozen.values[id] = values[id] ?? '';
    frozen[key] = resolve(form[key], m[key], values);
  }
  return withMeta(form, { ...m, snapshot: frozen });
}
export function match(text, n) {
  if (!n.target) return;
  const re = new RegExp(
    n.target.replace(/[.*+?^$(){}|[\]\\]/g, '\\$&'),
    n.caseSensitive ? 'gu' : 'giu',
  );
  let result,
    i = 0;
  for (const m of text.matchAll(re)) {
    result = { from: m.index, to: m.index + m[0].length };
    if (++i === (n.occurrence === 'first' ? 1 : n.occurrence)) return result;
  }
  if (n.occurrence === 'last') return result;
}
const plain = (key, text) => (key === 'ticket' ? text.replace(/^#+/, '') : text);
function condition(r, form, meta, values, type, now) {
  const key = r.field;
  const a = key.startsWith('var:')
    ? values[key.slice(4)] || ''
    : key === 'type'
      ? type
      : plain(key, form[key] ?? values[key] ?? '');
  if (r.op === 'range') return within(clock(now), r.from, r.to);
  if (r.op === 'day') return now.getDay() === Number(r.value);
  if (r.op === 'valid') return !!a && isValidCNPJ(a);
  if (r.op === 'original') return meta.models?.[key] === a;
  if (r.op === 'manual') return !!meta.manual?.[key];
  return compare(a, r.op, r.value);
}
export function compose(parts, lib, values, model, key, type) {
  let text = '',
    spans = [];
  for (const p of parts) {
    let add = p.text || '',
      refs = [];
    if (p.kind === 'hub') {
      const h = lib.hub.find((x) => x.id === p.ref);
      ensure(h, 'Item do Hub indisponível.');
      add = h.text;
      refs = binding(lib, h.id, add);
    }
    if (p.kind === 'variable') {
      const v = catalog(lib.vars).find((x) => x.id === p.ref);
      ensure(v, 'Variável ausente.');
      refs = [link(v)];
      add = refs[0].token;
    }
    if (p.kind === 'model') {
      add = model[key] || '';
      refs = binding(lib, key + '-' + type, add);
    }
    spans = shiftSpans(spans, text.length, text.length, add.length, refs);
    ensure(text.length + add.length <= 100000, 'Saída excessiva.');
    text = bounded(text + add);
  }
  checkSpans(text, spans);
  ensure(
    spans.every((s) => Object.hasOwn(values, s.id)),
    'Variável removida do modelo.',
  );
  const output = resolve(text, spans, values);
  return editors.includes(key) ? { text, spans, output } : { text: output, spans: [] };
}

// Materialize only resolved occurrences. Keep pending tokens editable across confirmation.
function freeze(content, values, pending, flow, resuming = false) {
  let text = '', offset = 0;
  const spans = [];
  for (const span of content.spans) {
    text += content.text.slice(offset, span.from);
    const owned = !resuming || span.freezeFlow === flow;
    if (owned && !pending.has(span.id)) {
      ensure(Object.hasOwn(values, span.id), 'Variável indisponível.');
      text = bounded(text + values[span.id]);
    } else {
      const from = text.length;
      text += span.token;
      spans.push({ ...span, ...(owned ? { freezeFlow: flow } : {}), from, to: text.length });
    }
    offset = span.to;
  }
  return { ...content, text: bounded(text + content.text.slice(offset)), spans };
}

function publish(meta, form, flow, publications, current, vars, now) {
  const previous = meta.dynamic.values;
  const fixed = flow.autoUpdateVariables === false;
  const pending = fixed && pendingBindings(previous, vars);
  const next = new Map(previous.map((v) => [v.id, v]));
  for (const item of publications) {
    next.set(item.id, fixed ? freeze(item, current, pending, flow.id) : item);
  }
  const entries = [...next.values()];
  ensure(entries.length <= 50, 'Limite de 50 vínculos por atendimento.');
  const waiting = pendingBindings(entries, vars);
  if (!fixed) {
    meta.dynamic.values = entries;
    return;
  }
  // Evaluate all simultaneous results against the same state, regardless of their UI order.
  const state = { ...meta, dynamic: { ...meta.dynamic, values: entries } };
  const values = valuesFor(form, state, vars, now);
  meta.dynamic.values = entries.map((v) => v.spans.length ? freeze(v, values, waiting, flow.id) : v);
  for (const key of editors) {
    if (!meta[key].some((s) => s.freezeFlow === flow.id)) continue;
    const content = { text: form[key], spans: meta[key] };
    const frozen = freeze(content, values, waiting, flow.id, true);
    if (meta.models?.[key] === form[key]) meta.models[key] = frozen.text;
    form[key] = frozen.text;
    meta[key] = frozen.spans;
  }
}

export function* program({
  budgetMeter: meter,
  source,
  type,
  flows,
  lib,
  preset,
  model = {},
  confirmed,
  selections = {},
  now = new Date(),
}) {
  const form = { ...source },
    m = readMeta(form),
    trace = [],
    warnings = [],
    overwrites = new Set(),
    writes = new Map();
  ensure(!m.snapshot, 'Registro finalizado.');
  let cache;
  const values = () => {
    if (!cache) {
      cache = valuesFor(form, m, lib.vars, now);
      meter.charge(cache);
    }
    return cache;
  };
  let lookup,
    budget = 300000;
  let focus = null;
  if (preset) {
    form.descricao = preset.description;
    if (source.descricao && source.descricao !== form.descricao && flows.length)
      overwrites.add('descricao');
  }
  validateGroup(flows);
  for (const flow of [...flows].sort((a, b) => a.order - b.order)) {
    cache = null;
    const resume = confirmed && m.dynamic?.flow === flow.id;
    if (!resume && flow.once && m.ran.includes(flow.id)) {
      warnings.push({ message: flow.name + ' já executada neste atendimento.' });
      continue;
    }
    meter.mark(flow.id);
    meter.flow = flow.id;
    const problem = validate(flow, lib)[0];
    if (problem)
      throw Object.assign(Error(flow.name + ' - ' + problem.message), { node: problem.node });
    const results = new Map();
    const materialize = (parts) =>
      parts.map((p) =>
        p.kind === 'output' || p.kind === 'field'
          ? { kind: 'text', text: p.kind === 'output' ? readPort(p, results) : form[p.ref] || '' }
          : p,
      );
    const scalar = (p) => {
      const text = compose(materialize([p]), lib, values(), model, 'descricao', type).text;
      meter.charge(text);
      return text;
    };
    const gate = flow.nodes.find((n) => n.kind === 'await');
    if (resume) {
      ensure(
        !m.dynamic.revision || m.dynamic.revision === flow.revision,
        'A definição mudou. Revise o fluxo antes de religar os resultados.',
      );
      ensure(
        gate && gate.id === m.dynamic.entry && gate.field === confirmed,
        'Confirmação incompatível com o fluxo atual.',
      );
      m.dynamic = { ...m.dynamic, source: form[confirmed], values: [] };
    } else if (
      flow.nodes.some((n) => n.slot || n.results?.some((r) => r.slot)) &&
      m.dynamic?.flow === flow.id
    )
      delete m.dynamic;
    let id = resume ? gate.next : flow.first;
    while (id !== 'end') {
      const n = flow.nodes.find((x) => x.id === id);
      const warn = (message) => warnings.push({ node: n.id, message });
      try {
        meter.step(flow, n);
        yield { kind: 'step', node: n.id };
        id = n.next;
        if (n.kind === 'delay') {
          const ms = delayMs(n);
          ensure(ms > 0, 'Tempo de espera inválido.');
          trace.push({
            flow: flow.name,
            flowId: flow.id,
            node: n.id,
            result: 'Aguardar ' + ms + ' ms',
          });
          yield { kind: 'delay', ms };
          continue;
        }
        if (n.kind === 'await') {
          ensure(
            !m.dynamic || m.dynamic.flow === flow.id,
            'Desvincule o contexto anterior antes de iniciar outro.',
          );
          m.dynamic = {
            flow: flow.id,
            revision: flow.revision,
            entry: n.id,
            field: n.field,
            source: null,
            values: [],
          };
          trace.push({
            flow: flow.name,
            flowId: flow.id,
            node: n.id,
            result: 'Aguardando confirmação',
            input: n.field,
          });
          break;
        }
        if (n.kind === 'stop') {
          trace.push({ flow: flow.name, flowId: flow.id, node: n.id, result: 'Interrompido' });
          break;
        }
        if (produces(n) || n.kind === 'switch') {
          const input =
            n.kind === 'lookup' && n.byId
              ? n.ref
              : compose(materialize(n.parts), lib, values(), model, 'descricao', type).text;
          const event = {
            flow: flow.name,
            flowId: flow.id,
            node: n.id,
            input,
            dependencies: n.parts.filter((p) => p.ref).map((p) => p.ref),
            result: 'Executado',
          };
          trace.push(event);
          if (n.kind === 'switch') {
            const c = n.cases.find(
              (c) => c.value.trim().toLowerCase() === input.trim().toLowerCase(),
            );
            meter.charge(input);
            id = c?.to || n.next;
            event.result = c?.value || 'Padrão';
            continue;
          }
          let text = input,
            spans = [],
            item = '',
            command = '',
            record;
          if (n.kind === 'extract') text = extract(input, n);
          if (n.kind === 'transform') text = transform(input, n);
          if (n.kind === 'lookup') {
            lookup ??= createLookup(lib);
            const hit =
              !n.byId && meter.remote ? yield { kind: 'lookup', node: n, input } : lookup(n, input);
            record = hit.item;
            text = hit.item?.text || '';
            spans = hit.spans;
            item = hit.item?.id || '';
            command = hit.command;
            checkSpans(text, spans);
          }
          const found = n.kind === 'lookup' ? !!item : text !== '';
          if (!found) {
            event.result = 'Ausente';
            text = n.results
              ? n.results.find((r) => r.id === 'primary' && r.property === 'value')?.fallback || ''
              : n.fallback || '';
            ensure(
              n.results || n.optional || text,
              n.kind === 'lookup'
                ? 'Nenhuma correspondência exata no Hub.'
                : 'Valor de origem ausente.',
            );
          }
          const current = values();
          ensure(
            spans.every((s) => Object.hasOwn(current, s.id)),
            'Variável do Hub indisponível.',
          );
          const output = bounded(resolve(text, spans, current));
          budget -= text.length + output.length + input.length;
          ensure(budget >= 0, 'Limite de resultados excedido.');
          const ports = { value: output, found, item, command };
          const publications = [];
          const publishedResults = [];
          if (n.kind === 'lookup') {
            ports.title = record?.title ?? '';
            ports.registered = record?.command ?? '';
            if (n.entity === 'Mensagem') ports.topic = record?.topic ?? '';
            // O modelo existe mesmo quando toda a saída depende de uma publicação futura.
            const pending = spans.length && !output
              ? pendingBindings(m.dynamic?.values || [], lib.vars)
              : null;
            const waiting = pending && spans.some((span) => pending.has(span.id));
            for (const r of hubResults(n)) {
              const property = hubProperties(n.entity)[r.property];
              const raw = !found && r.property === 'value' && n.results ? '' : ports[r.property];
              const missing = !(r.property === 'value' && waiting) && (raw == null || raw === '');
              const value = missing ? r.fallback || '' : raw;
              ensure(
                !n.results || !missing || r.optional || value,
                found
                  ? 'Propriedade ausente no Hub - ' + property
                  : 'Nenhuma correspondência exata no Hub.',
              );
              const content = r.property === 'value' && found && !missing;
              if (n.results) {
                budget -= String(value).length;
                ensure(budget >= 0, 'Limite de resultados excedido.');
                ports['result:' + r.id] = value;
              }
              publishedResults.push({ property, name: r.name, slot: r.slot, value, missing });
              if (r.slot)
                publications.push({
                  id: r.slot,
                  text: content ? text : bounded(String(value)),
                  spans: content ? spans : [],
                });
            }
          } else if (n.slot) publications.push({ id: n.slot, text, spans });
          meter.charge(input, text, ports);
          results.set(n.id, ports);
          event.state = found ? 'success' : text ? 'fallback' : 'absent';
          if (publishedResults.length) event.results = publishedResults;
          event.ports = ports;
          event.output = output;
          if (publications.length) {
            if (!m.dynamic || m.dynamic.flow !== flow.id) {
              ensure(!m.dynamic, 'Já existe um contexto vinculado. Desvincule antes de trocar.');
              m.dynamic = { flow: flow.id, values: [] };
            }
            cache = null;
            publish(m, form, flow, publications, current, lib.vars, now);
          }
          continue;
        }
        if (n.kind === 'if') {
          const context = values();
          const checks = n.rules.map((r) =>
            r.left
              ? compare(scalar(r.left), r.op, r.right ? scalar(r.right) : r.value || '')
              : condition(
                  r.right ? { ...r, value: scalar(r.right) } : r,
                  form,
                  m,
                  context,
                  type,
                  now,
                ),
          );
          const yes = n.group === 'all' ? checks.every(Boolean) : checks.some(Boolean);
          const reasons = n.rules.map((r, i) => {
            const label =
              fields[r.field] ||
              (r.field.startsWith('var:')
                ? catalog(lib.vars).find((v) => v.id === r.field.slice(4))?.name
                : r.field === 'type'
                  ? 'Tipo'
                  : 'Relógio');
            return [
              label,
              operators[r.op],
              r.op === 'range' ? r.from + '–' + r.to : r.value,
              checks[i] ? '(sim)' : '(não)',
            ]
              .filter(Boolean)
              .join(' ');
          });
          meter.charge(reasons);
          if (!yes) id = n.no;
          trace.push({
            flow: flow.name,
            flowId: flow.id,
            node: n.id,
            result: (yes ? 'Sim' : 'Não') + ' - ' + reasons.join(' - '),
          });
          continue;
        }
        const { field: k, mode } = n,
          a = form[k] || '',
          span = selections[k];
        const entry = {
          flow: flow.name,
          flowId: flow.id,
          node: n.id,
          result: fields[k] + ' - ' + modes[mode],
        };
        trace.push(entry);
        if (mode === 'fill' && plain(k, a).trim()) {
          entry.state = 'skipped';
          entry.result += ' - já preenchido';
          continue;
        }
        let from = 0,
          to = a.length;
        if (['replace', 'select', 'cursor', 'selection'].includes(mode)) {
          const found = ['cursor', 'selection'].includes(mode)
            ? a === source[k]
              ? span
              : null
            : match(a, n);
          if (
            !found ||
            found.from < 0 ||
            found.to > a.length ||
            found.from > found.to ||
            (mode === 'selection' && found.to === found.from)
          ) {
            if (n.skip) {
              entry.state = 'skipped';
              entry.result += ' - ignorada (alvo ausente)';
              warn('Etapa ignorada. Alvo ausente em ' + fields[k]);
              continue;
            }
            throw Error(
              'Alvo não encontrado em ' + fields[k] + '. Revise o texto e as etapas anteriores.',
            );
          }
          from = found.from;
          to = found.to;
          entry.result += ' [' + from + ', ' + to + ']';
          if (mode === 'cursor') from = to;
        }
        if (focuses.includes(mode)) {
          ensure(!focus, 'Escolha apenas um foco final.');
          if (mode === 'start') to = 0;
          if (mode === 'end') from = a.length;
          focus = { field: k, from, to, only: mode === 'focus' };
          continue;
        }
        ensure(focus?.field !== k, 'Mova a seleção para depois da escrita.');
        const content = compose(
          mode === 'model' ? [{ kind: 'model' }] : materialize(n.parts),
          lib,
          values(),
          model,
          k,
          type,
        );
        let { text, spans } = flow.autoUpdateVariables === false && content.spans.length
          ? freeze(content, values(), pendingBindings(m.dynamic?.values || [], lib.vars), flow.id)
          : content;
        if (!text) {
          entry.state = 'skipped';
          warn('Conteúdo vazio. Campo preservado.');
          continue;
        }
        if (mode === 'after') {
          from = a.length;
          const sep = a ? n.separator || '' : '';
          spans = shiftSpans(spans, 0, 0, sep.length);
          text = sep + text;
        }
        if (mode === 'before') {
          to = 0;
          if (a) text += n.separator || '';
        }
        ensure(a.length - (to - from) + text.length <= 100000, 'Saída excessiva.');
        let next = bounded(a.slice(0, from) + text + a.slice(to));
        if (!editors.includes(k))
          ensure(!/[\r\n]/.test(next), 'Este campo aceita apenas uma linha.');
        if (k === 'cnpj') {
          ensure(/^[a-z0-9./-]+$/i.test(next) && isValidCNPJ(next), 'CNPJ inválido.');
          next = maskCNPJ(next);
          if (next !== a) Object.assign(form, { companyName: '', cnpjSnapshotId: null });
        }
        if (k === 'ticket') {
          ensure(/^#?\d+$/.test(next), 'Ticket inválido. Use dígitos.');
          next = '#' + next.replace(/^#/, '');
        }
        if (k === 'clientName') ensure(next.length <= 160, 'Nome excede 160 caracteres.');
        if (
          to > from &&
          plain(k, source[k] || '').trim() &&
          m.models?.[k] !== source[k] &&
          next !== a
        )
          overwrites.add(k);
        if (writes.get(k) === flow.id && to > from) warn('Escrita repetida em ' + fields[k]);
        if (writes.has(k) && writes.get(k) !== flow.id && to > from)
          throw Error(
            'Escrita conflitante em ' +
              fields[k] +
              ' com ' +
              flows.find((f) => f.id === writes.get(k)).name,
          );
        writes.set(k, flow.id);
        if (editors.includes(k)) {
          m[k] = checkSpans(next, shiftSpans(m[k], from, to, text.length, spans));
          if (mode === 'model') {
            m.models = { ...m.models, [k]: next };
            m.manual = { ...m.manual, [k]: false };
          }
        }
        meter.charge(next, content.output ?? text);
        cache = null;
        form[k] = next;
        entry.output = content.output ?? text;
      } catch (error) {
        if (trace.at(-1)?.node === n.id) {
          trace.at(-1).state = 'error';
          trace.at(-1).result = 'Falhou';
        }
        throw Object.assign(Error(flow.name + ' - ' + error.message), {
          node: n.id,
          trace,
          code: error.code,
        });
      }
    }
    if (flow.once) m.ran = [...new Set([...m.ran, flow.id])];
  }
  const out = values();
  ensure(JSON.stringify(m).length <= 900000, 'Metadados excessivos.');
  const resolved = Object.fromEntries(editors.map((k) => [k, resolve(form[k], m[k], out)]));
  meter.charge(resolved, m);
  meter.check();
  return {
    form: withMeta(form, m),
    trace,
    warnings,
    overwrites: [...overwrites],
    focus,
    resolved,
    usage: meter.summary(),
  };
}

export function prepare(input) {
  let simulated = 0;
  const budgetMeter = new Budget({ clock: () => performance.now() + simulated });
  const iterator = program({ ...input, budgetMeter });
  let step = iterator.next();
  while (!step.done) {
    if (step.value.kind === 'delay') {
      simulated += step.value.ms;
      budgetMeter.wait += step.value.ms;
      budgetMeter.check();
    }
    step = iterator.next();
  }
  return step.value;
}
// Same iterator as live execution. Only deliberate waits advance the virtual clock.
export function simulate(input, signal) {
  let simulated = 0;
  const meter = new Budget({ signal, clock: () => performance.now() + simulated });
  return executePlan(input, meter, {
    advance(ms) {
      simulated += ms;
    },
  });
}
export async function executePlan(input, meter, runtime) {
  const it = program({ ...input, budgetMeter: meter });
  try {
    let step = it.next();
    while (!step.done) {
      let result;
      if (step.value.kind === 'delay') {
        const ms = step.value.ms;
        const start = meter.clock();
        if (start - meter.start + ms >= limits.total)
          throw Object.assign(Error('Tempo total insuficiente para a espera.'), {
            code: 'timeout',
          });
        if (runtime.advance) {
          runtime.advance(ms);
          meter.wait += ms;
        } else {
          runtime.show('waiting', 'Aguardando ' + ms + ' ms');
          await pause(ms, meter.signal);
          meter.wait += Math.min(ms, meter.clock() - start);
          meter.check();
          await runtime.verify();
          runtime.show('running', 'Executando');
        }
      } else if (step.value.kind === 'lookup') {
        result = await runtime.lookup(step.value.node, step.value.input);
      } else if (meter.clock() - meter.slice >= limits.slice) {
        await pause(0, meter.signal);
        meter.slice = meter.clock();
      }
      meter.check();
      step = it.next(result);
    }
    return step.value;
  } finally {
    it.return();
  }
}
