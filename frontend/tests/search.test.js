import test from 'node:test';
import assert from 'node:assert/strict';
import { defaults, indexRows, search, excerpt } from '../src/features/attendances/search/search.js';
const rows = indexRows([
  {
    number: 1,
    type: 'phone',
    openedAt: '2026-01-01T02:59Z',
    tratativa: 'NF-e REJEIÇÃO   225',
    category: 'Fiscal',
    cnpj: '12.ABC.345/01DE-35',
    companyName: 'Ação Ltda',
    status: 'finalized',
  },
  {
    number: 2,
    type: 'ticket',
    openedAt: '2026-01-02T10:00Z',
    tratativa: '225 é uma rejeição',
    ticket: '#5678',
    notes: 'privado',
  },
  {
    number: 3,
    type: 'phone',
    openedAt: '2026-01-03T10:00Z',
    tratativa: 'rejeição',
    descricao: 'descrição',
  },
]);
const run = (query, f = {}) =>
  search(rows, query, { ...defaults, ...f }, '2026-01-03').map((r) => r.number);
test('frase, cobertura, acentos e ordem estável', () => {
  assert.deepEqual(run('rejeicao 225'), [1, 2, 3]);
  assert.deepEqual(run('rejeicao 225', { mode: 'exact' }), [1]);
  assert.deepEqual(run('rejeicao 225', { mode: 'all' }), [1, 2]);
  assert.deepEqual(run('225', { required: ['NF-e'], excluded: ['privado'] }), [1]);
  assert.deepEqual(run('privado'), []);
  assert.deepEqual(run('privado', { fields: ['notes'] }), [2]);
  assert.deepEqual(run('225', { fields: ['notes', 'tratativa'], excluded: ['privado'] }), [1]);
});
test('filtros combinados e data de São Paulo', () => {
  assert.deepEqual(
    run('', {
      period: 'custom',
      from: '2025-12-31',
      to: '2025-12-31',
      cnpj: '12abc345',
      company: 'acao',
      categories: ['Fiscal'],
      status: 'finalized',
    }),
    [1],
  );
  assert.deepEqual(run('', { type: 'ticket', ticket: '567' }), [2]);
  assert.deepEqual(run('', { period: 'today' }), [3]);
  assert.deepEqual(run('', { sort: 'old' }), [1, 2, 3]);
});
test('trecho destacado preserva acentos, HTML literal e texto original', () => {
  const raw = '🌐 <img> REJEIÇÃO 225';
  const parts = excerpt(raw, 'rejeicao 225', defaults);
  assert.equal(parts.map((p) => p.text).join(''), raw);
  assert.equal(parts.find((p) => p.highlight).text, 'REJEIÇÃO 225');
});
