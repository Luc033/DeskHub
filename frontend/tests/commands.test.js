import test from 'node:test';
import assert from 'node:assert/strict';
import { EditorState } from '@codemirror/state';
import { undo, redo } from '@codemirror/commands';
import { wordHistory } from '../src/features/attendances/editor/editorCommands.js';
import { run, pressed, shortcut } from '../src/features/attendances/editor/formatCommands.js';
function mock(doc, anchor = 0, head = doc.length) {
  let state = EditorState.create({ doc, selection: { anchor, head }, extensions: [wordHistory] });
  return {
    get state() {
      return state;
    },
    dispatch: (tr) => {
      state = tr.state ?? state.update(tr).state;
    },
    focus() {},
    text: () => state.doc.toString(),
  };
}
test('estilos reversíveis UTF16 e seleção invertida', () => {
  for (const [kind, m] of [
    ['bold', '**'],
    ['italic', '*'],
    ['code', '`'],
  ]) {
    const v = mock('Á 🌐 fim', 4, 2);
    run(v, kind);
    assert.equal(v.text(), 'Á ' + m + '🌐' + m + ' fim');
    assert.ok(v.state.selection.main.anchor > v.state.selection.main.head);
    assert.equal(pressed(v.state, kind), true);
    undo(v);
    assert.equal(v.text(), 'Á 🌐 fim');
    redo(v);
    run(v, kind);
    assert.equal(v.text(), 'Á 🌐 fim');
    const blank = mock('');
    run(blank, kind);
    assert.equal(blank.text(), m + m);
    run(blank, kind);
    assert.equal(blank.text(), '');
  }
});
test('blocos, estilo parcial, misto e combinado', () => {
  for (const [s, a, b, k, expected] of [
    ['um\n\ndois', 0, 8, 'bold', '**um**\n\n**dois**'],
    ['**abc**', 3, 4, 'bold', '**a**b**c**'],
    ['**um** dois', 0, 11, 'bold', '**um dois**'],
    ['**abc**', 2, 5, 'italic', '***abc***'],
    ['***abc***', 3, 6, 'bold', '*abc*'],
    ['**x**', 3, 3, 'bold', '**x**'],
    ['- um\n- dois\nfim', 0, 12, 'ordered', '1. um\n2. dois\nfim'],
    ['um\ndois\nfim', 0, 8, 'heading', '### um\n### dois\nfim'],
    ['2. um', 5, 5, 'enter', '2. um\n3. '],
    ['- ', 2, 2, 'enter', ''],
    ['[a](https://site)', 6, 7, 'italic', '[a](https://site)'],
    ['```\nabc\n```', 4, 7, 'bold', '```\nabc\n```'],
  ]) {
    const v = mock(s, a, b);
    run(v, k);
    assert.equal(v.text(), expected, s);
  }
});
test('teclado físico, composição e AltGr', () => {
  const ev = { ctrlKey: true, shiftKey: true, code: 'Digit3', key: '#' };
  assert.equal(shortcut(ev), 'heading');
  assert.equal(shortcut({ ...ev, altKey: true }), undefined);
  assert.equal(shortcut({ ...ev, isComposing: true }), undefined);
});
