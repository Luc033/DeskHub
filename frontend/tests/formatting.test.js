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

const sample = readFileSync(new URL('./editor-preview.txt', import.meta.url), 'utf8');
const contents = (s, kind) =>
  parseFormatting(s)
    .filter((t) => t.kind === kind)
    .map((t) => s.slice(t.start, t.end));
test('título de três hashtags', () => assert.deepEqual(contents(sample, 'heading'), ['Configuração']));
test('imagem não inverte negrito de texto vizinho', () => {
  assert.deepEqual(contents(sample, 'bold').slice(0, 2), [
    'Preferências (![preferencias](images/cog.png))> Notas fiscais> Natureza de operação',
    'Incluir',
  ]);
});
test('listas consecutivas com negrito multilinha', () => {
  for (const marker of ['•', '-', '*']) {
    const body = 'Produto\n' + marker + ' NCM\n' + marker + ' Grupo de Produtos';
    assert.deepEqual(contents(marker + ' **' + body + '**', 'bold'), [body]);
  }
});
test('links mantêm ênfase externa', () => {
  for (const [marker, kind] of [
    ['*', 'italic'],
    ['**', 'bold'],
  ]) {
    const body = '[Hiperlink](https://example.com/path(x))';
    const text = marker + body + marker;
    assert.deepEqual(contents(text, kind), [body]);
    assert.deepEqual(contents(text, 'link'), ['Hiperlink']);
  }
});

test('somente ### no início com conteúdo', () => {
  for (const text of [
    '#1234',
    '###',
    '###  ',
    '#### título',
    '###tag',
    '  ### título',
    '`### código`',
    'https://example.com/### título',
    '\\### teste',
  ])
    assert.deepEqual(contents(text, 'heading'), []);
});

test('intervalos UTF-16, escape, precedência de código, URL e imagem', () => {
  const inner = 'ação ![ícone](images/cog.png) > [site](https://example.org/(abc)*d) `**literal**`';
  for (const [mark, kind] of [
    ['**', 'bold'],
    ['*', 'italic'],
  ]) {
    const text = '🌐 01.ABC.345/01DE-35 ' + mark + inner + mark + ' normal';
    assert.deepEqual(contents(text, kind), [inner]);
    assert.deepEqual(contents(text, 'image'), ['ícone']);
    assert.deepEqual(contents(text, 'link'), ['site']);
    assert.deepEqual(contents(text, 'code'), ['**literal**']);
  }
  assert.deepEqual(contents('**a *b* c**', 'italic'), ['b']);
  assert.deepEqual(contents('**a *b* c**', 'bold'), ['a *b* c']);
  assert.deepEqual(contents('**a \\** b**', 'bold'), ['a \\** b']);
  assert.deepEqual(contents('**a\n \nsem formato**', 'bold'), []);
  assert.deepEqual(contents('**pendente e **válido**', 'bold'), ['válido']);
  assert.deepEqual(parseFormatting('```\n### código\n**literal**\n```'), []);
  assert.deepEqual(parseFormatting('\\![escapado](images/cog.png)'), []);
  assert.deepEqual(contents('*um\n- dois\n* três*', 'italic'), ['um\n- dois\n* três']);
});

import { iconRegistry } from '../src/features/attendances/editor/images/iconRegistry.js';
test('catálogo exato e compatibilidade restrita com o ícone sair', () => {
  assert.equal(iconRegistry.size, 20);
  for (const url of iconRegistry.keys()) {
    const [image] = parseFormatting('![nome](' + url + ')');
    assert.equal(image.kind, 'image');
    assert.ok(iconRegistry.get(image.url).icon);
  }
  assert.equal(iconRegistry.get('https://invalid.example/cog.png'), undefined);
  const odd = '[sair](images/sign-out.png))';
  assert.equal(parseFormatting(odd)[0].to, odd.length - 1);
  assert.equal(parseFormatting(odd)[0].kind, 'image');
  assert.equal(parseFormatting(odd.slice(0, -1))[0].kind, 'link');
  assert.equal(parseFormatting('[outro](images/sign-out.png))')[0].kind, 'link');
});

test('fechamentos adjacentes só encerram dois níveis já abertos', () => {
  assert.deepEqual(contents('**um *dois***', 'bold'), ['um *dois*']);
  assert.deepEqual(contents('*um **dois***', 'italic'), ['um **dois**']);
  assert.deepEqual(contents('***ambíguo***', 'bold'), []);
});
