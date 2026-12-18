import { useLayoutEffect, useState, useRef } from 'react';
import { Smile, X, Plus } from 'lucide-react';
import { useCatalog, matches, fold } from './catalog';
import Symbol, { Notice } from './Symbol';
import EmojiForm from './EmojiForm';
import { replace } from '../attendances/editor/editorCommands';
export default function EmojiPicker({ target, editorRef, onClose }) {
  const { active, reload } = useCatalog();
  const [query, search] = useState(''),
    [create, setCreate] = useState(false),
    [error, setError] = useState('');
  const ref = useRef();
  const list = active
    .filter((i) => matches(i, query))
    .sort(
      (a, b) =>
        Number(fold(b.command) === fold(query)) -
        Number(fold(a.command) === fold(query)),
    );
  useLayoutEffect(() => {
    const dialog = ref.current,
      previous = document.activeElement;
    dialog.showModal();

    const timer = setTimeout(reload, 0);
    return () => {
      clearTimeout(timer);
      if (dialog.open) {
        dialog.close();
        previous?.focus({ preventScroll: true });
      }
    };
  }, [reload]);
  useLayoutEffect(() => {
    if (!create) ref.current.querySelector('input').focus();
  }, [create]);
  function choose(item) {
    if (!item) return;
    const { view, doc, to } = target;
    if (
      view !== editorRef.current ||
      !view.dom.isConnected ||
      view.state.readOnly ||
      view.state.doc !== doc ||
      !view.state.selection.main.eq(target.selection)
    )
      return setError('Texto ou seleção alterados. Abra o seletor novamente.');
    ref.current.close();
    onClose();
    replace(view, item.value, to, to);
  }
  return (
    <>
      {' '}
      <dialog
        ref={ref}
        className="em-dialog em-picker"
        aria-label="Emojis"
        onCancel={(e) => {
          e.preventDefault();
          onClose();
        }}
        onClick={(e) => {
          if (e.target === ref.current) onClose();
        }}
        onKeyDown={(e) => {
          if (create || e.nativeEvent.isComposing) return;
          e.stopPropagation();
          if (e.key === 'Enter' && e.target.tagName === 'INPUT') {
            e.preventDefault();
            choose(list[0]);
          }
          const step = { ArrowDown: 1, ArrowUp: -1 }[e.key];
          if (step) {
            e.preventDefault();
            const buttons = [...ref.current.querySelectorAll('[data-item]')],
              idx = buttons.indexOf(e.target);
            buttons[
              idx < 0
                ? step > 0
                  ? 0
                  : buttons.length - 1
                : (idx + step + buttons.length) % buttons.length
            ]?.focus();
          }
        }}
      >
        <header>
          <span className="em-tile">
            <Smile />
          </span>
          <div className="flex-1">
            <h2>Emojis</h2>
            <span className="text-xs">Inserir na Tratativa Final</span>
          </div>
          <button onClick={onClose} aria-label="Fechar">
            <X />
          </button>
        </header>
        <div className="px-4 py-2">
          <input
            aria-label="Buscar emoji"
            type="search"
            value={query}
            placeholder="Pesquisar em emojis…"
            onChange={(e) => search(e.target.value)}
          />
          <Notice />
          {error && <p role="alert">{error}</p>}
        </div>
        <div className="overflow-auto px-3 pb-2">
          {!list.length && (
            <p className="p-4">
              {query ? 'Nenhum emoji encontrado.' : 'Nenhum emoji ativo.'}
            </p>
          )}
          {list.map((i) => (
            <button
              key={i.id}
              data-item={i.id}
              type="button"
              className="flex w-full items-center gap-3 rounded-lg p-2 text-left"
              onClick={() => choose(i)}
              title={i.name + ' • ' + i.value}
            >
              <Symbol item={i} />
              <span className="truncate flex-1 font-semibold">{i.name}</span>
              <code className="text-xs opacity-75 truncate max-w-[38%]">
                {i.command && ':' + i.command}
              </code>
            </button>
          ))}
        </div>
        <footer>
          <button className="em-primary w-full" onClick={() => setCreate(true)}>
            <Plus size={16} />
            Cadastrar novo emoji
          </button>
        </footer>
      </dialog>{' '}
      {create && (
        <EmojiForm
          onClose={(saved) => {
            setCreate(false);
            if (saved) {
              search('');
              setError('Emoji cadastrado. Selecione para inserir.');
            }
          }}
        />
      )}
    </>
  );
}
