import test from 'node:test';
import assert from 'node:assert/strict';
import { searchHub } from '../src/automation/searchHub.js';
test('Hub preserva códigos e ordena comandos antes dos demais resultados', () => {
  const rows = [
    { title: 'Rejeição 529' },
    { title: 'Rejeição 1528' },
    { title: 'Rejeição 528', text: 'Conteúdo fiscal' },
    { title: 'Atalho', command: 'rejeicao' },
  ];
  assert.deepEqual(searchHub(rows, 'rejeicao 528'), [rows[2]]);
  assert.deepEqual(searchHub(rows, 'rejeicoa 528'), [rows[2]]);
  assert.equal(searchHub(rows, 'REJEIÇÃO')[0], rows[3]);
  assert.deepEqual(searchHub(rows, 'conteudo fiscal'), [rows[2]]);
  assert.deepEqual(searchHub(rows, 'je'), []);
});
