import FormatBar from './FormatBar';
import { Undo, Redo, Eraser, Eye, CodeXml } from 'lucide-react';
import { undo, redo } from '@codemirror/commands';
import { replace } from './editorCommands';

export default function EditorToolbar({
  label,
  readOnly,
  editorRef,
  available,
  reset,
  preview,
  togglePreview,
}) {
  function action(command) {
    const view = editorRef.current;
    view.focus();
    command(view);
  }
  const modeLabel = (preview ? 'Mostrar Markdown bruto' : 'Mostrar prévia formatada') + ' — ' + label;
  const buttons = [
    ['Desfazer', Undo, undo, available?.undo],
    ['Refazer', Redo, redo, available?.redo],
    ['Limpar', Eraser, (view) => replace(view, reset(), 0, view.state.doc.length), true],
  ];
  return (
    <div className="flex flex-wrap gap-1 items-center">
      {!readOnly && <FormatBar editorRef={editorRef} label={label} />}
      <button
        type="button"
        title={modeLabel}
        aria-label={modeLabel}
        className="p-2 rounded-lg text-teal-700 bg-teal-50 hover:bg-teal-100 dark:text-teal-200 dark:bg-teal-950 dark:hover:bg-teal-900"
        onMouseDown={(e) => e.preventDefault()}
        onClick={togglePreview}
      >
        {preview ? <CodeXml size={16} /> : <Eye size={16} />}
      </button>
      {buttons.map(([name, icon, command, enabled]) => {
        const Icon = icon;
        return (
          <button
            key={name}
            type="button"
            title={name}
            aria-label={name + ' ' + label}
            disabled={readOnly || !enabled}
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
