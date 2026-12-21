import FormatBar from './FormatBar';
import { Undo, Redo, Eraser, Eye, CodeXml } from 'lucide-react';
import { undo, redo } from '@codemirror/commands';
import { insert } from '../../../automation/bindings';

export default function EditorToolbar({
  label,
  readOnly,
  editorRef,
  available,
  reset,resetRefs,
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
    ['Limpar', Eraser, (view) => insert(view,reset(),resetRefs?.(reset())||[],{from:0,to:view.state.doc.length}), true],
  ];
  return (
    <div className="flex flex-wrap gap-1 items-center">
      {!readOnly && <FormatBar editorRef={editorRef} label={label} />}
      <button
        type="button"
        title={modeLabel}
        aria-label={modeLabel}
        aria-pressed={preview}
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
            className="text-xs"
          >
            <Icon size={15} />
            {name === 'Limpar' && name}
          </button>
        );
      })}
    </div>
  );
}
