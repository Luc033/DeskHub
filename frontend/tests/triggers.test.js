import test from 'node:test';
import assert from 'node:assert/strict';
import { findTrigger } from '../src/lib/attendanceTriggers.js';
test('atalhos ancorados fora de URLs, código e expressões', () => {
  for (const text of [
    '12:00',
    'https://x/a',
    '<div>x',
    'a/b',
    '3 <4',
    '[texto :a',
    '`comando /a',
    '[link](https://a?b&c',
  ]) {
    assert.equal(findTrigger(text, text.length), null);
  }
  for (const symbol of '/|:&<') {
    const text = 'item\n' + symbol + 'cmd';
    assert.equal(findTrigger(text, text.length).start, 5);
  }
});
