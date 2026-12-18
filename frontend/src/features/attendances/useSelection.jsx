import { useState } from 'react';
import { ListChecks, Trash2 } from 'lucide-react';
export function useSelection(rows, request, revision, date, tab, blocked, onDelete) {
  const [state, set] = useState(null);
  if (
    state &&
    (state.request !== request ||
      state.revision !== revision ||
      state.date !== date ||
      state.tab !== tab)
  )
    set(null);
  const selected = rows.filter((row) => state?.ids.includes(row.id));
  function clear() {
    set({ request, revision, date, tab, ids: [] });
  }
  function toggle(id) {
    if (blocked) return;
    const ids = state.ids;
    set({ ...state, ids: ids.includes(id) ? ids.filter((v) => v !== id) : [...ids, id] });
  }
  const n = selected.length;
  return {
    active: !!state,
    toggle,
    selected: (id) => !!state?.ids.includes(id),
    button: !state && rows.length > 0 && (
      <button className="dh-btn" disabled={blocked} onClick={clear}>
        <ListChecks size={18} />
        Selecionar atendimentos
      </button>
    ),
    bar: state && (
      <div className="dh-card flex flex-wrap items-center p-3 gap-3 text-sm">
        <strong aria-live="polite" className="mr-auto">
          {n} selecionados{n > 200 && ' · Máximo de 200 por operação'}
        </strong>
        <button className="dh-btn" onClick={clear}>
          Limpar seleção
        </button>
        <button className="dh-btn" onClick={() => set(null)}>
          Cancelar
        </button>
        <button
          disabled={blocked || !n || n > 200 || n !== state.ids.length}
          className="dh-btn dh-delete"
          onClick={() => onDelete(selected)}
        >
          <Trash2 size={17} />
          Excluir selecionados ({n})
        </button>
      </div>
    ),
  };
}
