import test from 'node:test';
import assert from 'node:assert/strict';
import {
  link,
  resolve,
  shiftSpans,
  valuesFor,
  validateVariables,
  validate,
  within,
  checkSpans,
} from '../src/automation/engine.js';
import { snapshot, prepare, withMeta, readMeta, contextFor, match } from '../src/automation/run.js';
const lib = {
  vars: [],
  presets: [{ id: 'p', active: true, type: 'both', description: 'Rejeição XXX em NF-e' }],
  hub: [],
};
const preset = lib.presets[0];
const source = withMeta(
  { clientName: 'Ana', ticket: '#001', notes: '', tratativa: '', descricao: 'Anterior', cnpj: '' },
  contextFor('Alex', '2026-12-21T03:00:00Z'),
);
const action = {
  id: 'a',
  kind: 'action',
  mode: 'select',
  field: 'descricao',
  target: 'XXX',
  occurrence: 'first',
  next: 'end',
  parts: [],
};
const flow = {
  id: 'f',
  name: 'Exemplo',
  type: 'both',
  trigger: 'shortcut',
  shortcut: 'p',
  order: 0,
  first: 'a',
  nodes: [action],
};
const run = (nodes, props) =>
  prepare({ source, type: 'phone', preset, flows: [{ ...flow, nodes }], lib, ...props });
test('preset precede a condição e a seleção terminal', () => {
  const cond = {
    id: 'a',
    kind: 'if',
    group: 'all',
    rules: [{ field: 'descricao', op: 'contains', value: 'XXX' }],
    next: 'b',
    no: 'end',
  };
  const b = { ...action, id: 'b' };
  const p = run([cond, b]);
  assert.equal(p.form.descricao.slice(p.focus.from, p.focus.to), 'XXX');
  assert.equal(
    p.form.descricao.slice(0, p.focus.from) + '528' + p.form.descricao.slice(p.focus.to),
    'Rejeição 528 em NF-e',
  );
  assert.equal(run([cond, b], { preset: { description: 'Outra' } }).focus, null);
  assert.deepEqual(match('😀XXX xxx', { ...action, occurrence: 2 }), { from: 6, to: 9 });
  assert.equal(match('xxx', { ...action, caseSensitive: true }), undefined);
  assert.equal(run([{ ...action, target: 'ausente', skip: true }]).warnings.length, 1);
  assert.throws(
    () => run([{ ...action, mode: 'replace', parts: [{ kind: 'text', text: '528' }], next: 'b' }, b]),
    /Alvo/,
  );
  assert.equal(source.descricao, 'Anterior');
});
test('grafo, foco por caminho e valores restritos', () => {
  const b = { ...action, id: 'b' };
  assert.ok(validate({ ...flow, nodes: [{ ...action, next: 'a' }] }, lib).length);
  assert.throws(() => run([{ ...action, next: 'b' }, b]), /foco/);
  const c = {
    id: 'a',
    kind: 'if',
    rules: [{ field: 'ticket', op: 'empty' }],
    group: 'any',
    next: 'b',
    no: 'z',
  };
  assert.equal(run([c, b, { ...b, id: 'z', field: 'notes', mode: 'start' }]).focus.field, 'notes');
  const write = { ...action, field: 'ticket', mode: 'set', parts: [{ kind: 'text', text: '000528' }] };
  assert.equal(run([write]).form.ticket, '#000528');
  assert.throws(() => run([{ ...write, field: 'cnpj' }]), /CNPJ/);
  assert.throws(
    () =>
      run([
        { ...write, next: 'b' },
        { ...b, mode: 'set', field: 'cnpj', parts: [{ kind: 'text', text: '528' }] },
      ]),
    /CNPJ/,
  );
  assert.equal(source.ticket, '#001');
});
test('vínculos explícitos, seleção parcial, histórico, zero e falso', () => {
  const token = '{{cliente}}',
    span = link({ name: 'cliente', id: 'cliente' });
  const text = token + '! ' + token;
  assert.equal(resolve(text, [span], { cliente: '' }), '! ' + token);
  assert.equal(resolve(text, [span], { cliente: 'Ana' }, 1, 6), '{clie');
  assert.equal(resolve(text, [span], { cliente: 0 }), '0! ' + token);
  assert.equal(resolve(text, [span], { cliente: false }), 'false! ' + token);
  assert.deepEqual(shiftSpans([span], 1, 2, 1), []);
  assert.throws(() => checkSpans('abc', [span]));
  const m = readMeta(source),
    values = valuesFor(source, m);
  assert.equal(values.data, '21/12/2026');
  assert.equal(values.hora, '00:00');
  const f = snapshot(withMeta({ ...source, notes: text }, { ...m, notes: [span] }), values);
  assert.equal(readMeta(f).snapshot.notes, 'Ana! ' + token);
  assert.equal(valuesFor({ ...f, clientName: 'Outro' }, readMeta(f)).cliente, 'Ana');
});
test('meia-noite, sobreposição, recursão e limites', () => {
  assert.equal(within('00:00', '18:00', '05:00'), true);
  assert.equal(within('12:00', '05:00', '12:00'), false);
  const v = {
    id: 'v',
    name: 'saudacao',
    label: 'Saudação',
    kind: 'hours',
    ranges: [
      { from: '05:00', to: '12:00' },
      { from: '12:00', to: '18:00' },
      { from: '18:00', to: '05:00' },
    ],
  };
  validateVariables([v]);
  assert.throws(
    () => validateVariables([{ ...v, ranges: [...v.ranges, { from: '04:00', to: '06:00' }] }]),
    /sobrepostas/,
  );
  assert.throws(
    () => validateVariables([{ ...v, kind: 'compose', parts: [{ kind: 'variable', ref: 'v' }] }]),
    /Ciclo/,
  );
  assert.throws(
    () => valuesFor(source, readMeta(source), [{ ...v, kind: 'fixed', value: 'a'.repeat(100001) }]),
    /excede/,
  );
});
test('origem viva do Hub, uma vez e referência excluída', () => {
  const f = {
    ...flow,
    once: true,
    nodes: [{ ...action, mode: 'after', field: 'notes', parts: [{ kind: 'hub', ref: 'x' }] }],
  };
  const apply = (text, form = source) =>
    prepare({ source: form, flows: [f], lib: { ...lib, hub: [{ id: 'x', text }] } });
  assert.equal(apply('A').form.notes, 'A');
  assert.equal(apply('B').form.notes, 'B');
  assert.equal(apply('B', apply('A').form).form.notes, 'A');
  assert.throws(() => prepare({ source, flows: [f], lib }), /Hub/);
});

test('ordem, confirmação conjunta, seleção válida e ausência de efeito na origem', () => {
  const write = (id, order, field, mode, text) => ({
    ...flow,
    id,
    name: id,
    trigger: 'create',
    order,
    nodes: [{ ...action, field, mode, parts: [{ kind: 'text', text }] }],
  });
  const first = write('one', 1, 'descricao', 'set', 'Base');
  const second = write('two', 2, 'descricao', 'after', ' nova');
  const third = write('three', 3, 'clientName', 'set', 'Outro');
  const plan = prepare({ source, lib, flows: [second, first, third] });
  assert.equal(plan.form.descricao, 'Base nova');
  assert.deepEqual(plan.overwrites, ['descricao', 'clientName']);
  assert.equal(source.clientName, 'Ana');
  assert.throws(() => prepare({ source, lib, flows: [first, { ...second, order: 1 }] }), /ordem/);
  assert.throws(
    () => prepare({ source, lib, flows: [first, write('other', 2, 'descricao', 'set', 'X')] }),
    /conflitante/,
  );
  const selection = write('manual', 0, 'descricao', 'selection', 'nova');
  assert.throws(() => prepare({ source, lib, flows: [selection] }), /Alvo/);
  assert.equal(
    prepare({ source, lib, flows: [selection], selections: { descricao: { from: 0, to: 8 } } }).form
      .descricao,
    'nova',
  );
});
test('variações de modelo, composição, renomeação e saudações', () => {
  const v = {
    id: 'variable',
    kind: 'hours',
    name: 'saudacao',
    label: 'Saudação',
    ranges: [
      { from: '05:00', to: '12:00', value: 'Bom dia' },
      { from: '12:00', to: '18:00', value: 'Boa tarde' },
      { from: '18:00', to: '05:00', value: 'Boa noite' },
    ],
  };
  const composed = {
    id: 'answer',
    kind: 'compose',
    name: 'resposta',
    label: 'Resposta',
    parts: [
      { kind: 'variable', ref: v.id },
      { kind: 'text', text: ', ' },
      { kind: 'variable', ref: 'cliente' },
    ],
  };
  validateVariables([v, composed]);
  for (const [hour, expected] of [
    [5, 'Bom dia'],
    [12, 'Boa tarde'],
    [18, 'Boa noite'],
    [0, 'Boa noite'],
  ]) {
    const result = valuesFor(
      source,
      readMeta(source),
      [{ ...v, name: 'cumprimento' }, composed],
      new Date(2026, 11, 21, hour),
    );
    assert.equal(result.answer, expected + ', Ana');
    assert.equal(resolve('{{saudacao}}', [link(v)], result), expected);
  }
});
