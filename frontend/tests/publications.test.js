import test from 'node:test';
import assert from 'node:assert/strict';
import { example } from '../src/automation/example.js';
import { link, validate, valuesFor } from '../src/automation/engine.js';
import { contextFor, prepare, readMeta, snapshot, withMeta } from '../src/automation/run.js';
import { simulateScenario } from '../src/automation/scenario.js';
import validMeta from '../../backend/src/lib/attendanceMeta.js';

function fiscal(auto, reverse = false) {
  const vars = ['codigo_rejeicao', 'resolucao_rejeicao'].map(name => ({
    id: name.replace('_', '-'), name, kind: 'slot', label: name,
  }));
  const preset = { id: 'p', description: 'Rejeição XXX em NF-e', active: true, type: 'both' };
  const hub = [
    { id: 'base', kind: 'Mensagem', text: 'Código {{codigo_rejeicao}} → {{resolucao_rejeicao}}' },
    { id: 'msg', kind: 'Mensagem', command: 'rejeicao-539', title: 'Duplicidade', text: 'Ver {{codigo_rejeicao}}' },
  ];
  const bindings = Object.fromEntries(hub.map(({ id, text }) => [id, {
    text, spans: vars.filter(v => text.includes(v.name)).map(v => link(v, text.indexOf(v.name) - 2)),
  }]));
  const nodes = example(preset, 'base', vars);
  nodes[5].results = [
    { id: 'body', name: 'orientacao', property: 'value', slot: vars[1].id },
    { id: 'title', name: 'titulo', property: 'title', slot: vars[0].id },
  ];
  delete nodes[5].slot;
  if (reverse) nodes[5].results.reverse();
  const flow = { id: 'f', name: 'NF-e', trigger: 'shortcut', shortcut: 'p', type: 'both', order: 1, first: 'base', nodes };
  if (auto !== undefined) flow.autoUpdateVariables = auto;
  const source = withMeta({ clientName: 'Ana', descricao: '', notes: '', tratativa: '', ticket: '', cnpj: '' }, contextFor('Teste'));
  return { source, lib: { vars, hub, bindings, presets: [preset] }, preset, flows: [flow], type: 'phone' };
}

const confirmed = 'Rejeição 539 em NF-e';
function run(input) {
  const first = prepare(input);
  const source = { ...first.form, descricao: confirmed, tratativa: first.form.tratativa + ' manual' };
  return prepare({ ...input, source, confirmed: 'descricao', preset: undefined });
}

for (const auto of [undefined, true, false]) for (const reverse of [false, true]) {
  test('NF-e, atualização ' + auto + ', ordem invertida ' + reverse, async () => {
    const input = fiscal(auto, reverse);
    const plan = run(input);
    const expected = auto === false ? 'Código 539 → Ver 539' : 'Código Duplicidade → Ver Duplicidade';
    assert.equal(plan.resolved.tratativa, expected + ' manual');
    assert.equal(plan.trace[0].ports.value, '539');
    assert.equal(plan.trace[1].output, 'rejeicao-539');
    assert.equal(plan.trace[2].ports['result:body'], 'Ver 539');
    const meta = readMeta(plan.form);
    assert.equal(meta.dynamic.values.length, 2);
    assert.equal(validMeta(plan.form), true);
    const values = valuesFor(plan.form, meta, input.lib.vars);
    assert.equal(values['codigo-rejeicao'], 'Duplicidade');
    const frozen = snapshot(plan.form, values);
    assert.ok(validMeta(frozen, plan.form, true));
    assert.equal(readMeta(frozen).snapshot.tratativa, expected + ' manual');
    assert.throws(() => prepare({ ...input, source: frozen }), /finalizado/);
    const sim = await simulateScenario({ ...input, source: { ...input.source, confirmed } });
    assert.equal(sim.resolved.tratativa, expected);
    assert.deepEqual(sim.trace.slice(-3).map(t => t.ports), plan.trace.map(t => t.ports));
  });
}

test('Distingue conflito no bloco, destino ausente e leitura prévia', () => {
  const input = fiscal(true);
  const flow = input.flows[0];
  flow.nodes[4].parts[1] = { kind: 'variable', ref: 'codigo-rejeicao' };
  assert.deepEqual(validate(flow, input.lib), []);
  assert.equal(run(input).trace[1].output, 'rejeicao-539');
  const last = flow.nodes[5];
  last.results[0].slot = 'codigo-rejeicao';
  assert.match(validate(flow, input.lib)[0].message, /mesmo bloco/);
  last.results[0].slot = 'ausente';
  assert.match(validate(flow, input.lib)[0].message, /indisponível/);
  flow.autoUpdateVariables = 'false';
  assert.ok(validate(flow, input.lib).some(e => e.node === 'root'));
});

test('Ciclos diretos, indiretos e em dados persistidos são rejeitados', () => {
  const input = fiscal(true);
  const { vars, bindings, hub } = input.lib;
  function reference(v) {
    const text = link(v).token;
    hub[1].text = text;
    bindings.msg = { text, spans: [link(v, 0)] };
  }
  reference(vars[1]);
  assert.throws(() => run(input), /Ciclo/);
  vars.push({ id: 'indireta', name: 'indireta', kind: 'transform', op: 'upper', ref: vars[1].id });
  reference(vars[2]);
  assert.throws(() => run(input), /Ciclo/);
  reference(vars[0]);
  const { form } = run(input);
  const meta = readMeta(form);
  const code = meta.dynamic.values.find(v => v.id === vars[0].id);
  code.text = link(vars[1]).token;
  code.spans = [link(vars[1], 0)];
  assert.equal(validMeta(withMeta(form, meta)), false);
  assert.throws(() => valuesFor(form, meta, vars), /Ciclo/);
});

test('Nova confirmação preserva ocorrências congeladas e a primeira publicação vazia', () => {
  const input = fiscal(false);
  const flow = input.flows[0];
  flow.nodes[5].results[0].optional = true;
  input.lib.hub[1].text = '';
  const { form, resolved } = run(input);
  assert.equal(resolved.tratativa, 'Código 539 →  manual');
  assert.deepEqual(readMeta(form).tratativa, []);
  input.lib.hub[1].text = 'Nova orientação';
  const next = prepare({ ...input, source: form, confirmed: 'descricao', preset: undefined });
  assert.equal(next.resolved.tratativa, resolved.tratativa);
  assert.equal(valuesFor(next.form, readMeta(next.form), input.lib.vars)['resolucao-rejeicao'], 'Nova orientação');
});

test('Resultado de bloco, nova ocorrência e caminho ignorado permanecem independentes', () => {
  const input = fiscal(false);
  const { nodes } = input.flows[0];
  nodes[5].next = 'append';
  nodes.push({
    id: 'append', kind: 'action', mode: 'after', field: 'tratativa', next: 'check',
    parts: [{ kind: 'text', text: ' / ' }, { kind: 'output', ref: 'number' },
      { kind: 'text', text: ' / ' }, { kind: 'variable', ref: 'codigo-rejeicao' }],
  }, {
    id: 'check', kind: 'if', group: 'all', rules: [{ field: 'descricao', op: 'empty' }],
    next: 'skip', no: 'end',
  }, {
    id: 'skip', kind: 'assign', name: 'ignorado', slot: 'codigo-rejeicao',
    parts: [{ kind: 'text', text: 'ignorado' }], next: 'end',
  });
  const plan = run(input);
  assert.equal(plan.resolved.tratativa, 'Código 539 → Ver 539 manual / 539 / Duplicidade');
  assert.equal(valuesFor(plan.form, readMeta(plan.form), input.lib.vars)['codigo-rejeicao'], 'Duplicidade');
});


test('API verifica dependência indireta na configuração do usuário', async () => {
  const input = fiscal(true);
  const { form } = run(input);
  const meta = readMeta(form);
  const vars = input.lib.vars;
  const composed = { id: 'composed', name: 'composta', kind: 'compose', parts: [{ ref: vars[1].id }] };
  const message = meta.dynamic.values.find(v => v.id === vars[1].id);
  message.text = link(composed).token;
  message.spans = [link(composed)];
  const db = { automationStudio: { async findUnique({ where }) {
    assert.equal(where.userId, 'user');
    return { configuration: { vars: [...vars, composed] } };
  } } };
  assert.equal(await validMeta.forUser(db, 'user', withMeta(form, meta)), false);
  composed.parts[0].ref = vars[0].id;
  assert.equal(await validMeta.forUser(db, 'user', withMeta(form, meta)), true);
  meta.dynamic.values.push(message);
  assert.equal(validMeta(withMeta(form, meta)), false);
});

test('Referência pendente dentro do Hub recebe só a primeira publicação no modo fixo', () => {
  for (const auto of [true, false]) {
    const input = fiscal(auto);
    const { vars, bindings, hub } = input.lib;
    const later = { id: 'later', name: 'depois', kind: 'slot', label: 'Depois' };
    vars.push(later);
    hub[1].text = link(later).token;
    bindings.msg = { text: hub[1].text, spans: [link(later)] };
    const { nodes } = input.flows[0];
    nodes[5].next = 'one';
    nodes.push(...['one', 'two'].map((id, index) => ({
      id, name: id, kind: 'assign', slot: later.id, next: index ? 'end' : 'two',
      parts: [{ kind: 'text', text: id }],
    })));
    const plan = run(input);
    assert.equal(plan.resolved.tratativa, auto ? 'Código Duplicidade → two manual' : 'Código 539 → one manual');
    assert.ok(validMeta(plan.form));
  }
});

test('A leitura após a junção usa a publicação do ramo efetivamente executado', () => {
  const input = fiscal(true);
  const flow = input.flows[0];
  flow.first = 'branch';
  const publication = (id, text) => ({
    id, name: id, kind: 'assign', slot: 'codigo-rejeicao', parts: [{ kind: 'text', text }], next: 'read',
  });
  flow.nodes = [
    { id: 'branch', kind: 'if', group: 'all', rules: [{field: 'ticket', op: 'empty'}], next: 'left', no: 'right' },
    publication('left', 'A'), publication('right', 'B'),
    { id: 'read', name: 'saida', kind: 'transform', method: 'join', parts: [{kind: 'variable', ref: 'codigo-rejeicao'}], next: 'end' },
  ];
  assert.equal(prepare(input).trace.at(-1).output, 'A');
  input.source.ticket = '#123';
  assert.equal(prepare(input).trace.at(-1).output, 'B');
  delete flow.nodes[1].slot;
  assert.ok(validate(flow, input.lib).some(e => e.node === 'read'));
});

test('A terceira publicação lê a segunda e preserva as duas saídas originais', () => {
  for (const auto of [true, false]) {
    const input = fiscal(auto);
    const { nodes } = input.flows[0];
    nodes[5].next = 'third';
    nodes.push({
      id: 'third', name: 'terceira', kind: 'assign', slot: 'codigo-rejeicao', next: 'end',
      parts: [{kind:'variable',ref:'codigo-rejeicao'}, {kind:'text',text:'!'}],
    });
    const plan = run(input);
    assert.equal(plan.trace[0].ports.value, '539');
    assert.equal(plan.trace[2].ports['result:title'], 'Duplicidade');
    assert.equal(plan.trace.at(-1).ports.value, 'Duplicidade!');
    const before = auto ? 'Código Duplicidade! → Ver Duplicidade! manual' : 'Código 539 → Ver 539 manual';
    assert.equal(plan.resolved.tratativa, before);
    const frozen = snapshot(plan.form, valuesFor(plan.form, readMeta(plan.form), input.lib.vars));
    input.lib.hub[1].text = 'Outro conteúdo';
    nodes[5].results.reverse();
    input.flows[0].autoUpdateVariables = !auto;
    assert.equal(readMeta(frozen).snapshot.tratativa, before);
    assert.deepEqual(valuesFor(frozen, readMeta(frozen), []), readMeta(frozen).snapshot.values);
    assert.throws(() => prepare({ ...input, source: frozen }), /finalizado/);
  }
});

test('Rejeita ciclo por composição e transformação e profundidade excessiva', async () => {
  const { pendingBindings, limits } = await import('../src/automation/engine.js');
  const refs = [{id:'a', spans:[{id:'b'}]}];
  const vars = [{id:'b',kind:'compose',parts:[{ref:'c'}]}, {id:'c',kind:'transform',ref:'a'}];
  assert.throws(() => pendingBindings(refs, vars), /Ciclo/);
  const chain = Array.from({length: limits.depth}, (_, i) => ({
    id: 'v' + i, spans: i ? [{id:'v'+(i-1)}] : [],
  }));
  assert.doesNotThrow(() => pendingBindings(chain));
  assert.throws(() => pendingBindings([...chain,{id:'extra',spans:[{id:chain.at(-1).id}]}]), /Profundidade/);
});
