import test from 'node:test';
import assert from 'node:assert/strict';
import { format, section } from '../src/features/attendances/company/formatCompanyData.js';
test('valores ausentes, identificadores, datas e grupos fiscais', () => {
  assert.equal(format('x', false), 'Não');
  assert.equal(format('x', true), 'Sim');
  assert.equal(format('x', null), 'Não informado');
  assert.equal(format('cnpj', '12ABC34501DE35'), '12.ABC.345/01DE-35');
  assert.equal(format('data', '2025-02-03'), '03/02/2025');
  assert.equal(format('cep', '01000000'), '01000-000');
  assert.match(format('capital_social', 0), /0,00/);
  assert.equal(section('regime_tributario'), 'Fiscal');
  assert.equal(section('novo'), 'Outros');
});
