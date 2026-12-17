import { useLayoutEffect, useRef, useState } from 'react';
import { safeUrl, parseFormatting } from './formattingParser';
import { replace } from './editorCommands';

export default function LinkEditorPopover({ link, onClose }) {
  const ref = useRef(null);
  const [title, setTitle] = useState(link.title);
  const [url, setUrl] = useState(link.url);
  const [error, setError] = useState('');
  const { from, to, view } = link;
  useLayoutEffect(() => {
    const dialog = ref.current;
    dialog.showModal();
    const box = dialog.getBoundingClientRect();
    dialog.style.left = Math.max(8, Math.min(link.left, window.innerWidth - box.width - 8)) + 'px';
    dialog.style.top =
      Math.max(8, Math.min(link.bottom + 6, window.innerHeight - box.height - 8)) + 'px';
    return () => dialog.close();
  }, [link]);

  function apply(remove) {
    if (view.state.doc !== link.doc) return setError('Texto alterado. Abra o link novamente.');
    const raw = '[' + title + '](' + url + ')';
    const parsed = parseFormatting(raw)[0];
    if (
      !remove &&
      (!safeUrl(url) ||
        parsed?.kind !== 'link' ||
        parsed.to !== raw.length ||
        parsed.title !== title ||
        parsed.url !== url)
    )
      return setError('Confira o título e a URL HTTP ou HTTPS.');
    ref.current.close();
    onClose();
    replace(view, remove ? link.title : raw, from, to);
  }
  return (
    <dialog
      ref={ref}
      aria-label="Editar link"
      onCancel={onClose}
      onKeyDown={(e) => {
        if (!e.nativeEvent.isComposing && e.key === 'Enter') {
          e.preventDefault();
          if (e.target.tagName === 'INPUT') apply(false);
          else e.target.click();
        }
      }}
      className="fixed m-0 w-80 max-w-[95vw] rounded-xl shadow-xl bg-white p-4 space-y-3 text-sm text-slate-800 backdrop:bg-transparent dark:bg-slate-800 dark:text-white"
    >
      <label className="block">
        Título
        <input
          autoFocus
          className="w-full rounded border p-2 dark:bg-slate-900"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
        />
      </label>
      <label className="block">
        URL
        <input
          className="w-full rounded border p-2 dark:bg-slate-900"
          value={url}
          onChange={(e) => setUrl(e.target.value)}
        />
      </label>
      {error && (
        <p role="alert" className="text-red-500">
          {error}
        </p>
      )}
      <div className="flex flex-wrap gap-3 items-center">
        <button
          type="button"
          className="text-blue-500 disabled:opacity-40"
          disabled={!safeUrl(url)}
          onClick={() => window.open(url, '_blank', 'noopener,noreferrer')}
        >
          Testar link
        </button>
        {link.kind === 'link' && link.start !== undefined && (
          <button type="button" onClick={() => apply(true)}>
            Remover link
          </button>
        )}
        <button type="button" onClick={onClose}>
          Cancelar
        </button>
        <button
          type="button"
          className="px-3 py-2 bg-emerald-700 text-white rounded-lg"
          onClick={() => apply(false)}
        >
          Salvar
        </button>
      </div>
    </dialog>
  );
}
