import test from 'node:test';
import assert from 'node:assert/strict';
import { defaults, chips, restrictive } from '../src/features/attendances/search/search.js';
test('padrão, contagem por grupo, campos e data neutra', () => {
  assert.deepEqual(defaults.fields, ['clientName','tratativa', 'descricao', 'companyName', 'cnpj', 'ticket']);
  assert.deepEqual(
    chips({ ...defaults, fields: [...defaults.fields].reverse(), reference: 'closedAt' }),
    [],
  );
  assert.equal(
    chips({ ...defaults, categories: ['Fiscal', 'Outra'], cnpj: '123', cnpjMatch: 'partial' }).length,
    2,
  );
  assert.equal(restrictive({ ...defaults, mode: 'all', sort: 'old', fields: [] }), false);
  assert.equal(restrictive({ ...defaults, description: 'ABC' }), true);
});
