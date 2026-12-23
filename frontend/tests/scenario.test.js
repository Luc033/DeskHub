import { test } from 'node:test';
import assert from 'node:assert/strict';
import { simulateScenario } from '../src/automation/scenario.js';
import { withMeta, contextFor } from '../src/automation/run.js';
import { link } from '../src/automation/engine.js';
import { example } from '../src/automation/example.js';

function scenario(descricao, confirmed = '', left = '"', right = '"') {
  const slot = { id: 'codigo', name: 'codigo_rejeicao', kind: 'slot', label: 'Código' };
  const preset = { id: 'p', active: true, type: 'both', description: 'erro XXX em NF-e' };
  const text = 'Retorno: {{codigo_rejeicao}}.';
  const lib = {
    presets: [preset],
    vars: [slot],
    hub: [{ id: 'm', kind: 'Mensagem', title: 'Modelo', text }],
    bindings: { m: { text, spans: [link(slot, 9)] } },
  };
  const [base, , gate, extract] = example(preset, 'm', lib.vars);
  base.next = gate.id;
  Object.assign(extract, { method: 'between', left, right, next: 'end', name: 'erro_txt' });
  const flow = {
    id: 'f', name: 'Erro', trigger: 'shortcut', shortcut: 'p', type: 'both', order: 1,
    first: base.id, nodes: [base, gate, extract],
  };
  const source = withMeta({
    descricao, confirmed, tratativa: '', notes: '', ticket: '', cnpj: '', clientName: '',
  }, contextFor('Teste'));
  return simulateScenario({ source, preset, type: 'phone', lib, flows: [flow] }, new AbortController().signal);
}

test('Simulação usa a descrição digitada depois do atalho e resolve o modelo do Hub', async () => {
  const result = await scenario('erro "teste" em NF-e');
  assert.equal(result.resolved.tratativa, 'Retorno: teste.');
  assert.equal(result.trace.length, 3);
  assert.equal((await scenario('erro (texto)', '', '(', ')')).resolved.tratativa, 'Retorno: texto.');
});

test('Confirmação explícita tem prioridade e campos vazios mantêm a espera', async () => {
  assert.equal((await scenario('erro "A"', 'erro "B"')).resolved.tratativa, 'Retorno: B.');
  assert.equal((await scenario('')).trace.length, 2);
});
