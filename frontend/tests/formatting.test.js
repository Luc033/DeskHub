import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { parseFormatting, safeUrl } from '../src/features/attendances/editor/formattingParser.js';

test('referência, itálico multilinha, listas e precedência', () => {
  const ref = readFileSync(new URL('./reference.txt', import.meta.url), 'utf8');
  const tokens = parseFormatting(ref);
  assert.ok(tokens.some((t) => t.kind === 'italic' && ref.slice(t.start, t.end).includes('\n')));
  assert.ok(tokens.some((t) => t.kind === 'image' && t.url === 'images/cog.png'));
  assert.ok(tokens.some((t) => t.kind === 'link' && t.title.startsWith('Temos um artigo')));
  assert.ok(tokens.filter((t) => t.kind === 'bold').length >= 9);
  assert.deepEqual(
    parseFormatting('1. *texto*\n* **a**\n- *b* e `c`').map((t) => t.kind),
    ['ordered', 'bullet', 'bold', 'bullet', 'italic', 'code'],
  );
  assert.deepEqual(parseFormatting('***ambíguo*** e **incompleto'), []);
  assert.deepEqual(
    parseFormatting('`**literal**`').map((t) => t.kind),
    ['code'],
  );
  assert.equal(parseFormatting('**a****b**').length, 2);
});

test('links com parênteses e restrição de protocolos', () => {
  const url = 'https://example.invalid/path(x)?a=b&y=2';
  assert.equal(parseFormatting('[t](' + url + ')')[0].url, url);
  assert.ok(safeUrl(url));
  for (const value of ['javascript:alert(1)', 'data:text/html,oi', '//example.org', 'file:///tmp/x'])
    assert.ok(!safeUrl(value));
});
