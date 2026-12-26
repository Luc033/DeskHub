import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  group,
  compare,
  sum,
  amount,
  belongs,
  aggregable,
  checkTag,
  label,
  profiles,
} from '../src/features/nfe/individual/model.js';
import catalog from '../src/features/nfe/catalog.json' with { type: 'json' };

test('comparação preserva precisão, sinal e escala sem assumir zero', () => {
  assert.equal(compare('10.000', '2'), 1);
  assert.equal(compare('-0.00001', '0'), -1);
  assert.equal(sum(['9999999999999999.9999999999', '0.0000000001']), '10000000000000000.0000000000');
  assert.equal(sum(['1.00', undefined, '0.045']), '1.045');
  assert.equal(sum([undefined]), null);
  assert.equal(sum(['x', '0.00']), null);
  assert.equal(amount('vBC', '0.00'), 'R$ 0,00');
  assert.equal(amount('vBC', undefined), '—');
  assert.equal(amount('vBC', 'x'), 'Valor inválido');
});
test('CST não indica ST e as modalidades preservam seus grupos', () => {
  for (const code of ['ICMS00', 'ICMS40', 'ICMS51', 'ICMS02', 'ICMSSN101', 'ICMSSN500']) {
    for (const [k, p] of Object.entries({
      CST: 'ICMS',
      CSOSN: 'ICMS',
      vICMSDif: 'ICMS',
      vICMSMono: 'ICMS',
      vICMSST: 'ICMS-ST',
      vFCPST: 'FCP',
      vBCSTRet: 'ICMS-ST',
    })) {
      assert.equal(group('det/imposto/ICMS/' + code + '/' + k), p);
    }
  }
  assert.equal(group('det/imposto/ICMSUFDest/vFCPUFDest'), 'DIFAL');
  assert.equal(checkTag({ label: 'ICM02 · Diferimento' }), 'vICMSDif');
});
test('alíquotas efetivas distinguem os componentes da reforma', () => {
  for (const k of ['gIBSUF', 'gIBSMun', 'gCBS']) {
    const f = {
      id: 'det/imposto/IBSCBS/gIBSCBS/' + k + '/gRed/pAliqEfet',
      group: 'IBS e CBS',
      tag: 'pAliqEfet',
      meta: { sum: true },
    };
    assert.equal(belongs(f, 'IBS'), k !== 'gCBS');
    assert.equal(belongs(f, 'CBS'), k === 'gCBS');
    assert.equal(aggregable(f), false);
  }
});
test('catálogo inteiro tem rótulo e cada campo de item tem destino', () => {
  for (const [path, entries] of Object.entries(catalog))
    for (const [tag, meta] of Object.entries(entries)) {
      assert.ok(label(tag, meta));
      if (!path.startsWith('infNFe/det')) continue;
      const id = path.slice(7) + '/' + tag;
      const p = group(id);
      assert.ok(profiles.includes(p) || ['Rastreabilidade', 'Informações adicionais'].includes(p), id);
      if (tag.startsWith('p')) assert.equal(aggregable({ tag, meta }), false);
    }
});
