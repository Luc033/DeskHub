import test from 'node:test';
import assert from 'node:assert/strict';
import fc from 'fast-check';
import { example } from '../src/automation/example.js';
import { prepare, readMeta, withMeta, contextFor, snapshot } from '../src/automation/run.js';
import { resolve, link, validate, valuesFor, shiftSpans } from '../src/automation/engine.js';
import { createLookup, extract, transform } from '../src/automation/dataflow.ts';
const vars = ['codigo_rejeicao', 'resolucao_rejeicao'].map((name) => ({
  id: name.replace('_', '-'),
  name,
  label: name,
  kind: 'slot',
}));
const text = 'Oi {{codigo_rejeicao}} → {{resolucao_rejeicao}}';
const preset = { id: 'p', description: 'rejeição XXX em NF-e', active: true, type: 'both' };
const hub = [
  { id: 'base', kind: 'Mensagem', text },
  ...['528', '539'].map((x, i) => ({
    id: x,
    kind: 'Mensagem',
    command: 'rejeicao-' + x,
    text: 'Resposta ' + i + ' {{cliente}}',
  })),
];
const lib = {
  vars,
  hub,
  presets: [preset],
  bindings: {
    base: { text, spans: vars.map((v) => link(v, text.indexOf('{{' + v.name))) },
    528: { text: hub[1].text, spans: [link({ id: 'cliente', name: 'cliente' }, 11)] },
  },
};
const flow = {
  id: 'f',
  trigger: 'shortcut',
  shortcut: 'p',
  name: 'Demo',
  type: 'both',
  order: 0,
  first: 'base',
  nodes: example(preset, 'base', vars),
};
const source = withMeta(
  { clientName: 'Ana', descricao: '', cnpj: '', ticket: '', notes: '', tratativa: '' },
  contextFor('Teste'),
);
const start = () => prepare({ lib, flows: [flow], source, preset, type: 'phone' });
const change = (form, x, data = lib) =>
  prepare({
    lib: data,
    flows: [flow],
    confirmed: 'descricao',
    source: { ...form, descricao: 'rejeição ' + x + ' em NF-e' },
    type: 'phone',
  });
test('dois eventos, recuperação, troca e congelamento', () => {
  const a = start();
  assert.equal(a.form.descricao.slice(a.focus.from, a.focus.to), 'XXX');
  const b = change(a.form, '528');
  assert.equal(b.resolved.tratativa, 'Oi 528 → Resposta 0 Ana');
  const draft = JSON.parse(JSON.stringify(b.form));
  draft.tratativa += ' manual';
  const c = change(draft, '539');
  assert.equal(c.resolved.tratativa, 'Oi 539 → Resposta 1 {{cliente}} manual');
  assert.equal(c.form.tratativa, draft.tratativa);
  assert.equal(c.trace.length, 3);
  const frozen = snapshot(c.form, valuesFor(c.form, readMeta(c.form), vars));
  assert.equal(readMeta(frozen).snapshot.tratativa, c.resolved.tratativa);
  assert.throws(() => change(frozen, '528'), /finalizado/);
  const edited = { ...draft, descricao: 'rejeição 999 em NF-e' };
  const meta = readMeta(edited);
  assert.equal(
    resolve(edited.tratativa, meta.tratativa, valuesFor(edited, meta, vars)),
    'Oi  →  manual',
  );
  assert.throws(() => change(draft, '999'), /Nenhuma/);
  assert.throws(
    () => change(draft, '528', { ...lib, hub: [...hub, { ...hub[1], id: 'dup' }] }),
    /duplicado/,
  );
  assert.throws(() => change(draft, '539', { ...lib, hub: hub.slice(0, 2) }), /Nenhuma/);
  assert.equal(b.resolved.tratativa, 'Oi 528 → Resposta 0 Ana');
});
test('portas inacessíveis, ciclos e exclusões', () => {
  const f = structuredClone(flow);
  f.nodes[3].parts = [{ kind: 'output', ref: 'message' }];
  assert.ok(validate(f, lib).some((x) => x.node === 'number'));
  f.nodes[5].next = 'gate';
  assert.ok(validate(f, lib).some((x) => x.message.includes('Ciclo')));
  assert.throws(
    () => createLookup(lib)({ byId: true, entity: 'Mensagem', ref: 'missing' }, ''),
    /excluída/,
  );
});
test('propriedades de códigos, normalização e edição manual', () => {
  fc.assert(
    fc.property(
      fc.stringMatching(/^[0-9]{1,20}$/),
      fc.string({ maxLength: 60 }),
      (digits, manual) => {
        assert.equal(
          extract('a' + digits + 'b', { method: 'numberBetween', left: 'a', right: 'b' }),
          digits,
        );
        assert.equal(transform('x' + digits, { method: 'digits' }), digits);
        const item = { kind: 'Mensagem', command: 'CÓD-' + digits, id: 'item', text: manual };
        assert.equal(
          createLookup({ hub: [item] })({ entity: 'Mensagem' }, 'cod-' + digits).item,
          item,
        );
        const a = start().form;
        const m = readMeta(a);
        m.tratativa = shiftSpans(m.tratativa, 0, 0, manual.length);
        const copy = withMeta({ ...a, tratativa: manual + a.tratativa }, m);
        assert.equal(change(copy, '528').resolved.tratativa, manual + 'Oi 528 → Resposta 0 Ana');
      },
    ),
    { numRuns: 200, seed: 370 },
  );
});

test('casos, valor alternativo, presença, comparação e interrupção', () => {
  const part = (ref) => ({ kind: 'output', ref });
  const f = {
    id: 'choice',
    trigger: 'manual',
    type: 'both',
    order: 1,
    name: 'Comparar',
    first: 'find',
    nodes: [
      {
        kind: 'lookup',
        id: 'find',
        entity: 'Mensagem',
        name: 'item',
        parts: [{ kind: 'field', ref: 'descricao' }],
        fallback: 'Sem item',
        next: 'case',
      },
      {
        kind: 'switch',
        id: 'case',
        parts: [{ ...part('find'), port: 'found' }],
        cases: [{ value: 'true', to: 'test' }],
        next: 'stop',
      },
      { kind: 'stop', id: 'stop', next: 'end' },
      {
        kind: 'if',
        id: 'test',
        group: 'all',
        rules: [
          { field: 'descricao', op: 'eq', value: '', right: { ...part('find'), port: 'command' } },
        ],
        next: 'fill',
        no: 'end',
      },
      {
        kind: 'action',
        id: 'fill',
        field: 'notes',
        mode: 'set',
        parts: [part('find')],
        next: 'end',
      },
    ],
  };
  const run = (descricao) =>
    prepare({ source: { ...source, descricao }, type: 'phone', flows: [f], lib });
  const absent = run('xyz');
  assert.equal(absent.trace[0].output, 'Sem item');
  assert.equal(absent.trace.at(-1).node, 'stop');
  assert.equal(run('rejeicao-528').form.notes, 'Resposta 0 Ana');
  f.nodes[1].cases.push({ value: 'TRUE', to: 'end' });
  assert.throws(() => run('xyz'), /distintos/);
});
test('rejeita revisão alterada, não religa edição sobreposta', () => {
  const f = { ...flow, revision: 1 };
  const a = prepare({ source, type: 'phone', flows: [f], lib, preset });
  const m = readMeta(a.form),
    span = m.tratativa[1];
  const edit = 'minha solução';
  m.tratativa = shiftSpans(m.tratativa, span.from, span.to, edit.length);
  const form = withMeta(
    { ...a.form, descricao: 'rejeição 539 em NF-e', tratativa: text.slice(0, span.from) + edit },
    m,
  );
  const resume = (revision) =>
    prepare({
      source: form,
      flows: [{ ...f, revision }],
      lib,
      type: 'phone',
      confirmed: 'descricao',
    });
  assert.throws(() => resume(2), /definição mudou/);
  assert.equal(resume(1).resolved.tratativa, 'Oi 539 → minha solução');
});
test('caminhos parciais não fornecem uma saída garantida', () => {
  const f = structuredClone(flow);
  f.nodes[2].next = 'if';
  f.nodes.push({
    kind: 'if',
    id: 'if',
    group: 'all',
    next: 'number',
    no: 'command',
    rules: [{ field: 'descricao', op: 'filled' }],
  });
  assert.ok(validate(f, lib).some((x) => x.node === 'command'));
});
