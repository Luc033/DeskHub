import { useCatalog } from '../../emojis/catalog';

import { run, shortcut } from './formatCommands';
import { Compartment, EditorState } from '@codemirror/state';
import { formatting, visualsField, setVisuals } from './formattingDecorations';
import LinkEditorPopover from './LinkEditorPopover';
import { useLayoutEffect, useRef, useState } from 'react';
import { EditorView, keymap, placeholder } from '@codemirror/view';
import {
  defaultKeymap,
  historyKeymap,
  redo,
  undoDepth,
  redoDepth,
  isolateHistory,
} from '@codemirror/commands';
import { wordHistory } from './editorCommands';

const presentation = new Compartment();
const theme = EditorView.theme({
  '&': { height: '100%', color: 'inherit', fontSize: '14px' },
  '&.cm-focused': { outline: 'none' },
  '.cm-scroller': {
    fontFamily: 'inherit',
    overflow: 'auto',
    lineHeight: '1.65',
  },
  '.cm-content': { padding: '16px', caretColor: 'currentColor' },
  '.cm-line': { padding: '0 4px' },
});

export default function AttendanceEditor({
  editorRef,
  id,
  label,
  initialValue,
  hint,
  preview,
  readOnly = false,
  ...callbacks
}) {
  const { visuals } = useCatalog();
  const [link, setLink] = useState(null);
  const [warning, setWarning] = useState('');

  const host = useRef(null);
  const initial = useRef(initialValue);
  const initialMode = useRef(preview);
  const handlers = useRef(callbacks);
  useLayoutEffect(() => {
    handlers.current = callbacks;
  });
  useLayoutEffect(() => {
    function command(kind) {
      setWarning('');
      return run(view, kind, { warn: setWarning, open: setLink });
    }
    const toolbar = (e) => command(e.detail);
    const view = new EditorView({
      parent: host.current,
      doc: initial.current,
      extensions: [
        theme,
        visualsField,
        presentation.of(initialMode.current ? formatting(setLink) : []),
        EditorState.readOnly.of(readOnly),
        EditorView.editable.of(!readOnly),
        readOnly ? EditorState.changeFilter.of(() => false) : wordHistory,
        EditorView.lineWrapping,
        placeholder(hint),
        EditorView.contentAttributes.of({
          id,
          'aria-label': label,
          'aria-multiline': 'true',
          ...(readOnly ? { 'aria-readonly': 'true', tabindex: '0' } : {}),
        }),
        readOnly
          ? []
          : EditorView.domEventHandlers({
              keydown: (e) => {
                if (e.isComposing || e.keyCode === 229) return false;
                if (handlers.current.onKeyDown?.(e)) return true;
                const kind = shortcut(e);
                return kind ? command(kind) : false;
              },
              focus: () => {
                handlers.current.onFocus?.();
              },
              blur: (_, view) => {
                view.dispatch({ annotations: isolateHistory.of('after') });
                handlers.current.onBlur?.();
              },
            }),
        keymap.of([
          { key: 'Mod-Shift-z', run: redo },
          ...historyKeymap,
          ...defaultKeymap,
        ]),
        readOnly
          ? []
          : EditorView.updateListener.of((update) => {
              if (update.docChanged || update.selectionSet)
                update.view.dom.dispatchEvent(new Event('dh-selection'));
              if (!update.docChanged) {
                if (
                  update.selectionSet &&
                  !update.state.selection.eq(update.startState.selection)
                )
                  handlers.current.onBlur?.();
                return;
              }
              handlers.current.onChange(update.state.doc.toString(), {
                undo: undoDepth(update.state) > 0,
                redo: redoDepth(update.state) > 0,
              });
              if (
                update.transactions.some(
                  (tr) =>
                    tr.isUserEvent('input.type') || tr.isUserEvent('delete'),
                )
              ) {
                const editor = update.view;
                requestAnimationFrame(() => {
                  if (editor.hasFocus) handlers.current.onTyping?.(editor);
                });
              } else handlers.current.onBlur?.();
            }),
      ],
    });
    view.dom.addEventListener('dh-format', toolbar);
    editorRef.current = view;
    return () => {
      view.dom.removeEventListener('dh-format', toolbar);
      editorRef.current = null;
      view.destroy();
    };
  }, [editorRef, id, label, hint, readOnly]);
  useLayoutEffect(() => {
    const view = editorRef.current;
    const current = presentation.get(view.state);
    if (Boolean(current.length) === preview) return;
    view.dispatch({
      effects: [
        view.scrollSnapshot(),
        presentation.reconfigure(preview ? formatting(setLink) : []),
      ],
    });
  }, [editorRef, preview]);
  useLayoutEffect(() => {
    const v = editorRef.current;
    v.dispatch({ effects: [v.scrollSnapshot(), setVisuals.of(visuals)] });
  }, [visuals, editorRef, id, label, hint, readOnly]);
  return (
    <>
      {warning && (
        <button
          type="button"
          role="alert"
          className="text-xs text-amber-800 bg-amber-50 p-1"
          onClick={() => setWarning('')}
        >
          {warning} ×
        </button>
      )}
      {link && (
        <LinkEditorPopover
          link={link}
          onClose={() => {
            setLink(null);
            editorRef.current?.focus();
          }}
        />
      )}
      <div
        ref={host}
        className="flex-1 min-h-0 overflow-hidden text-slate-700 dark:text-slate-200"
      />
    </>
  );
}
