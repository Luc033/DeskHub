import { Undo, Redo, Eraser } from 'lucide-react';
import { undo, redo } from '@codemirror/commands';
import { replace } from './editorCommands';

export default function EditorToolbar({ label, editorRef, available, reset }) {
  function action(command) {
    const view = editorRef.current;
    view.focus();
    command(view);
  }
  const buttons = [
    ['Desfazer', Undo, undo, available?.undo],
    ['Refazer', Redo, redo, available?.redo],
    ['Limpar', Eraser, (view) => replace(view, reset(), 0, view.state.doc.length), true],
  ];
  return (
    <div className="flex gap-1 items-center">
      {buttons.map(([name, icon, command, enabled]) => {
        const Icon = icon;
        return (
          <button
            key={name}
            type="button"
            title={name}
            aria-label={name + ' ' + label}
            disabled={!enabled}
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => action(command)}
            className="flex gap-1 items-center p-2 text-xs rounded-lg text-slate-600 dark:text-slate-300 disabled:opacity-40 enabled:hover:bg-slate-200 dark:enabled:hover:bg-slate-700"
          >
            <Icon size={15} />
            {name === 'Limpar' && name}
          </button>
        );
      })}
    </div>
  );
}
