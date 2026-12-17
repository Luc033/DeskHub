import test from 'node:test';
import assert from 'node:assert/strict';
import { descriptionText } from '../src/lib/attendanceClipboard.js';
test('prefixo único e ticket opcional', () => {
  const text = '  erro 🌐 / NF-e ';
  for (const id of [undefined, null, '', ' ', '#', '  ## '])
    assert.equal(descriptionText(text, id), 'Auxílio referente ' + text);
  for (const id of [123, '#123', '##123', ' # #123 '])
    assert.equal(descriptionText(text, id), 'Auxílio referente ' + text + ' | referente ticket #123');
});
