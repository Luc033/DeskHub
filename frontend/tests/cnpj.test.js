import test from 'node:test';
import assert from 'node:assert/strict';
import { isValidCNPJ, maskCNPJ, editCNPJ, normalizeCNPJ } from '../src/lib/cnpj.js';
test('máscaras numérica e alfanumérica e alterações intermediárias', () => {
  const value = '04.252.011/0001-10';
  assert.ok(isValidCNPJ(value));
  assert.ok(isValidCNPJ('12abc34501de35'));
  assert.ok(!isValidCNPJ('12abc34501de3A'));
  assert.equal(maskCNPJ('04252011000110'), value);
  for (const i of [2, 6, 10, 15]) {
    const input = value.slice(0, i) + value.slice(i + 1);
    for (const back of [true, false]) {
      const start = i + Number(back);
      const row = editCNPJ(
        { value, start, end: start },
        input,
        i,
        back ? 'deleteContentBackward' : 'deleteContentForward',
      );
      const at = normalizeCNPJ(value.slice(0, i)).length - Number(back);
      const raw = normalizeCNPJ(value);
      assert.equal(normalizeCNPJ(row.value), raw.slice(0, at) + raw.slice(at + 1));
    }
  }
  assert.equal(normalizeCNPJ(maskCNPJ('04.2A52.011/0001-10')), '042A52011000110');
});
