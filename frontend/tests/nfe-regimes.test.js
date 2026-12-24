import assert from 'node:assert/strict';
import test from 'node:test';
import { display } from '../src/features/nfe/components/values.js';

test('C21a - regime declarado, sem inferência a partir do CRT', () => {
  // NT 2025.002 v1.62, C21a. Expectativas externas ao catálogo gerado.
  for (const [code, expected] of [
    ['1', /^1 - Simples Nacional.*opção pelo regime regular/],
    ['2', /^2 - Regime Normal.*pendente.*Simples sem regime regular/],
    ['3', /^3 - Regime Normal.*pendente.*excesso de sublimite sem regime regular/],
    ['4', /^4 - Regime Normal.*pendente.*com regime regular/],
    ['9', /^9$/],
    [null, /^Não informado$/],
  ]) assert.match(display('tpRegimeIBSCBS', code), expected);
  for (const [code, expected] of [
    ['1', 'Simples Nacional'], ['2', 'Simples Nacional com excesso de sublimite'],
    ['3', 'Regime Normal'], ['4', 'MEI'],
  ]) assert.equal(display('CRT', code), code + ' - ' + expected);
});

test('Apresentação preserva zeros, escala, sinais e data local do documento', () => {
  for (const [tag, xml, label] of [
    ['vUnCom','1000.0012345678','R$ 1.000,0012345678'],
    ['vCBS','0.00','R$ 0,00'], ['pAliqEfet','5.7000','5,7000%'],
    ['qCom','0.0050','0,0050'], ['CFOP','0101','0101'],
    ['dhEmi','2026-01-31T23:59:00-03:00','31/01/2026 às 23:59:00'],
    ['vIBS',null,'Não informado'], ['vIBS','abc','Valor inválido'],
  ]) assert.equal(display(tag, xml), label);
});
