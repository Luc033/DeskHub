import { test } from 'node:test';
import assert from 'node:assert/strict';
import { EditorState } from '@codemirror/state';
import { undo, redo } from '@codemirror/commands';
import { wordHistory, replace } from '../src/features/attendances/editor/editorCommands.js';

test('palavras, colagem, restauração da seleção e descarte de redo', () => {
  const editor = {
    state: EditorState.create({ extensions: wordHistory }),
    focus() {},
    dispatch: (spec) => {
      editor.state = spec.state ?? editor.state.update(spec).state;
    },
  };
  const insert = (text, userEvent = 'input.type') =>
    editor.dispatch({ ...editor.state.replaceSelection(text), userEvent });
  for (const c of 'duas palavras') insert(c);
  undo(editor);
  assert.equal(editor.state.doc.toString(), 'duas ');
  redo(editor);
  insert(' linha\nextra', 'input.paste');
  undo(editor);
  assert.equal(editor.state.doc.toString(), 'duas palavras');
  editor.dispatch({ selection: { anchor: 0, head: 4 } });
  replace(editor, '🎉');
  assert.equal(editor.state.doc.toString(), '🎉 palavras');
  undo(editor);
  assert.equal(editor.state.selection.main.head, 4);
  assert.equal(editor.state.selection.main.anchor, 0);
  insert('outras');
  assert.equal(redo(editor), false);
});
