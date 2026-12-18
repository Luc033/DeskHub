import { Check, Trash2 } from 'lucide-react';
import './selection.css';
export function CardAction({ selection, row, remove }) {
  return selection.active ? (
    <label className="dh-check" onClick={(e) => e.stopPropagation()}>
      <input
        type="checkbox"
        aria-label={'Selecionar atendimento de ID interno ' + row.number}
        checked={selection.selected(row.id)}
        onChange={() => selection.toggle(row.id)}
      />
      <Check size={17} strokeWidth={3} aria-hidden />
    </label>
  ) : (
    <button
      aria-label={'Excluir atendimento de ID interno ' + row.number}
      onClick={(e) => {
        e.stopPropagation();
        remove();
      }}
      className="p-2 text-slate-500 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors shrink-0 dark:text-slate-400 dark:hover:bg-red-950/30 dark:hover:text-red-400"
    >
      <Trash2 size={17} />
    </button>
  );
}
