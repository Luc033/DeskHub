import { createElement } from 'react';
import { Heading3, Bold, Italic, Link, Code, List, ListOrdered, Image } from 'lucide-react';
import { useEffect, useState } from 'react';
import { pressed } from './formatCommands';
const actions = [
  ['heading', Heading3, 'Título H3', 'Ctrl+Shift+3'],
  ['bold', Bold, 'Negrito', 'Ctrl+B'],
  ['italic', Italic, 'Itálico', 'Ctrl+I'],
  ['link', Link, 'Hiperlink', 'Ctrl+K'],
  ['code', Code, 'Código'],
  ['bullet', List, 'Lista não ordenada', 'Ctrl+Shift+8'],
  ['ordered', ListOrdered, 'Lista ordenada', 'Ctrl+Shift+7'],
  ['image', Image, 'Inserir ícone'],
];
export default function FormatBar({ editorRef, label }) {
  const [active, setActive] = useState({});
  useEffect(() => {
    const view = editorRef.current;
    if (!view) return;
    function sync() {
      const next = Object.fromEntries(actions.map(([k]) => [k, pressed(view.state, k)]));
      setActive((old) => (actions.every(([k]) => old[k] === next[k]) ? old : next));
    }
    view.dom.addEventListener('dh-selection', sync);
    sync();
    return () => view.dom.removeEventListener('dh-selection', sync);
  }, [editorRef]);
  return (
    <div
      role="group"
      aria-label={'Formatar ' + label}
      className="flex flex-wrap items-center gap-0.5 text-slate-600 dark:text-slate-200"
    >
      {actions.map(([kind, Icon, name, keys]) => (
        <button
          key={kind}
          type="button"
          aria-label={name + ' — ' + label}
          aria-pressed={active[kind] ?? false}
          title={name + (keys ? ' (' + keys + ')' : '')}
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => {
            const v = editorRef.current;
            v.focus();
            v.dom.dispatchEvent(new CustomEvent('dh-format', { detail: kind }));
          }}
          className="p-1.5 rounded-md hover:bg-teal-100 dark:hover:bg-slate-700 focus-visible:ring-2 focus-visible:ring-teal-500 motion-safe:transition-colors aria-pressed:bg-teal-700 aria-pressed:text-white aria-[pressed=mixed]:bg-teal-200 aria-[pressed=mixed]:text-teal-900"
        >
          {createElement(Icon, { size: 16 })}
        </button>
      ))}
      <span className="mx-1 h-5 border-r border-slate-300" />
    </div>
  );
}
