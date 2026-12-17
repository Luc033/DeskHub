import { useState, useLayoutEffect, useRef } from 'react';
import { iconRegistry } from './iconRegistry';
import SolidIcon from './SolidIcon';
import { replace } from '../editorCommands';
const fold = (s) => s.normalize('NFD').replace(/\p{M}/gu, '').replaceAll('_', ' ').toLowerCase();
const descriptions = [
  'Preferências locais · ajustes configurações engrenagem',
  'Central · menu',
  'Carrinho multi · compras',
  'Lixeira cinza · excluir',
  'Três pontos horizontais · opções',
  'Três pontos verticais · opções',
  'Calendário · data',
  'Central de ajuda · suporte',
  'Filtro · filtrar',
  'Impressão · imprimir',
  'Lixeira vermelha · excluir',
  'Notificações · sino',
  'Observação · alerta',
  'Aviso · alerta',
  'Atenção · perigo',
  'Dica · informação',
  'Link externo · abrir',
  'Preferências · ajustes configurações',
  'Central de extensões · apps',
  'Sair · logout',
];
const entries = Array.from(iconRegistry, ([url, data], i) => ({ ...data, url, name: descriptions[i] }));
export default function IconPicker({ link, onClose }) {
  const dialog = useRef(null);
  const [query, setQuery] = useState('');
  const [error, setError] = useState(false);
  const items = entries.filter((i) => fold(i.name + ' ' + i.label).includes(fold(query)));
  useLayoutEffect(() => {
    const el = dialog.current;
    el.showModal();
    return () => el.close();
  }, []);
  function choose(item) {
    if (!item) return;
    const { view, doc, to } = link;
    if (view.state.doc !== doc || view.state.readOnly) return setError(true);
    dialog.current.close();
    onClose();
    replace(view, '![' + item.label + '](' + item.url + ')', to, to);
  }
  return (
    <dialog
      ref={dialog}
      aria-label="Inserir ícone"
      onCancel={onClose}
      className="m-auto w-96 max-w-[94vw] rounded-2xl p-4 bg-white text-slate-800 shadow-xl dark:bg-slate-800 dark:text-white backdrop:bg-slate-900/30"
      onKeyDown={(e) => {
        if (e.nativeEvent.isComposing) return;
        if (e.key === 'Enter' && e.target.tagName === 'INPUT') {
          e.preventDefault();
          choose(items[0]);
        }
        if (['ArrowDown', 'ArrowUp', 'ArrowRight', 'ArrowLeft'].includes(e.key)) {
          if (e.target.tagName === 'INPUT' && !['ArrowDown', 'ArrowUp'].includes(e.key)) return;
          e.preventDefault();
          const buttons = [...dialog.current.querySelectorAll('[data-item]')];
          const index = buttons.indexOf(e.target);
          const step = { ArrowDown: 5, ArrowUp: -5, ArrowRight: 1, ArrowLeft: -1 }[e.key];
          buttons[index === -1 ? 0 : (index + step + buttons.length * 5) % buttons.length]?.focus();
        }
      }}
    >
      <div className="flex justify-between mb-3">
        <strong>Inserir ícone</strong>
        <button type="button" onClick={onClose}>
          Fechar
        </button>
      </div>
      <input
        autoFocus
        aria-label="Buscar ícone"
        type="search"
        placeholder="Buscar ícone…"
        className="w-full border p-2 rounded-lg dark:bg-slate-900"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
      />
      <div className="grid grid-cols-5 gap-2 mt-3">
        {items.map((item) => (
          <button
            data-item
            key={item.url}
            aria-label={item.name}
            title={item.name}
            type="button"
            className={
              'grid place-items-center p-3 border rounded-lg hover:bg-teal-50 dark:hover:bg-slate-700 focus-visible:ring-2 dh-icon-' +
              item.tone
            }
            onClick={() => choose(item)}
          >
            <SolidIcon icon={item.icon} />
          </button>
        ))}
      </div>
      {!items.length && <p>Nenhum ícone encontrado.</p>}
      {error && <p role="alert">Texto alterado. Abra o seletor novamente.</p>}
    </dialog>
  );
}
