import { Compartment, EditorState } from '@codemirror/state';
import { formatting } from './formattingDecorations';
import LinkEditorPopover from './LinkEditorPopover';
import { useLayoutEffect, useRef, useState } from 'react';
import { EditorView, keymap, placeholder } from '@codemirror/view';
import {
  defaultKeymap,
  historyKeymap,
  undoDepth,
  redoDepth,
  isolateHistory,
} from '@codemirror/commands';
import { wordHistory } from './editorCommands';

const presentation = new Compartment();
const theme = EditorView.theme({
  '&': { height: '100%', color: 'inherit', fontSize: '14px' },
  '&.cm-focused': { outline: 'none' },
  '.cm-scroller': { fontFamily: 'inherit', overflow: 'auto', lineHeight: '1.65' },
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
  const [link, setLink] = useState(null);
  const host = useRef(null);
  const initial = useRef(initialValue);
  const initialMode = useRef(preview);
  const handlers = useRef(callbacks);
  useLayoutEffect(() => {
    handlers.current = callbacks;
  });
  useLayoutEffect(() => {
    const view = new EditorView({
      parent: host.current,
      doc: initial.current,
      extensions: [
        theme,
        presentation.of(initialMode.current ? formatting(setLink) : []),
        EditorState.readOnly.of(readOnly),
        EditorView.editable.of(!readOnly),
        readOnly ? EditorState.changeFilter.of(() => false) : wordHistory,
        EditorView.lineWrapping,
        placeholder(hint),
        EditorView.contentAttributes.of({
          id, 'aria-label': label, 'aria-multiline': 'true',
          ...(readOnly ? { 'aria-readonly': 'true', tabindex: '0' } : {}),
        }),
        readOnly ? [] : EditorView.domEventHandlers({
          keydown: (e) => !e.isComposing && handlers.current.onKeyDown?.(e),
          focus: () => {
            handlers.current.onFocus?.();
          },
          blur: (_, view) => {
            view.dispatch({ annotations: isolateHistory.of('after') });
            handlers.current.onBlur?.();
          },
        }),
        keymap.of([...historyKeymap, ...defaultKeymap]),
        readOnly ? [] : EditorView.updateListener.of((update) => {
          if (!update.docChanged) {
            if (update.selectionSet && !update.state.selection.eq(update.startState.selection))
              handlers.current.onBlur?.();
            return;
          }
          handlers.current.onChange(update.state.doc.toString(), {
            undo: undoDepth(update.state) > 0,
            redo: redoDepth(update.state) > 0,
          });
          if (
            update.transactions.some((tr) => tr.isUserEvent('input.type') || tr.isUserEvent('delete'))
          ) {
            const editor = update.view;
            requestAnimationFrame(() => {
              if (editor.hasFocus) handlers.current.onTyping?.(editor);
            });
          } else handlers.current.onBlur?.();
        }),
      ],
    });
    editorRef.current = view;
    return () => {
      editorRef.current = null;
      view.destroy();
    };
  }, [editorRef, id, label, hint, readOnly]);
  useLayoutEffect(() => {
    const view = editorRef.current;
    const current = presentation.get(view.state);
    if (Boolean(current.length) === preview) return;
    view.dispatch({
      effects: [view.scrollSnapshot(), presentation.reconfigure(preview ? formatting(setLink) : [])],
    });
  }, [editorRef, preview]);
  return (
    <>
      {link && <LinkEditorPopover link={link} onClose={() => setLink(null)} />}
      <div ref={host} className="flex-1 min-h-0 overflow-hidden text-slate-700 dark:text-slate-200" />
    </>
  );
}
