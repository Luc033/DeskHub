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

test('troca de caractere, seleção e colagem conservam o sufixo e o cursor', () => {
  const value = '04.252.011/0001-10';
  for (const [start, end, text] of [
    [0, 1, 'a'],
    [4, 9, 'BC12'],
    [17, 18, '9'],
    [0, 18, '12abc34501de35'],
  ]) {
    const prefix = value.slice(0, start) + text;
    const result = editCNPJ(
      { value, start, end },
      prefix + value.slice(end),
      prefix.length,
      'insertFromPaste',
    );
    assert.equal(result.value, maskCNPJ(prefix + value.slice(end)));
    assert.equal(result.start, maskCNPJ(prefix).length);
    assert.equal(result.end, result.start);
  }
});
