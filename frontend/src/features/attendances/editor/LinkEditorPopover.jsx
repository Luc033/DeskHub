import { useLayoutEffect, useRef, useState } from 'react';
import { Link2, X, ExternalLink } from 'lucide-react';
import { safeUrl, parseFormatting } from './formattingParser';
import { replace } from './editorCommands';
import './linkPopover.css';

export default function LinkEditorPopover({ link, onClose }) {
  const ref = useRef(null);
  const [title, setTitle] = useState(link.title);
  const [url, setUrl] = useState(link.url);
  const [error, setError] = useState('');
  const { from, to, view } = link;
  const editing = link.start !== undefined;
  const raw = '[' + title + '](' + url + ')';
  const token = parseFormatting(raw)[0];
  const validUrl = safeUrl(url);
  const validTitle = title.trim() && !title.includes(']') && !title.includes('[');
  const valid =
    validTitle &&
    validUrl &&
    token?.kind === 'link' &&
    token.to === raw.length &&
    token.title === title &&
    token.url === url;

  useLayoutEffect(() => {
    const dialog = ref.current;
    dialog.showModal();
    function position() {
      const viewport = window.visualViewport;
      const x = viewport?.offsetLeft || 0,
        y = viewport?.offsetTop || 0;
      const width = viewport?.width || innerWidth,
        height = viewport?.height || innerHeight;
      dialog.style.maxWidth = width - 16 + 'px';
      dialog.style.maxHeight = height - 16 + 'px';
      const box = dialog.getBoundingClientRect();
      const anchor = link.anchor?.isConnected
        ? link.anchor.getBoundingClientRect()
        : (view.state.doc === link.doc && view.dom.isConnected && view.coordsAtPos(link.head ?? from)) ||
          link;
      const below = anchor.bottom + 6;
      const top = below + box.height <= y + height - 8 ? below : anchor.top - box.height - 6;
      dialog.style.left = Math.max(x + 8, Math.min(anchor.left, x + width - box.width - 8)) + 'px';
      dialog.style.top = Math.max(y + 8, Math.min(top, y + height - box.height - 8)) + 'px';
    }
    const observer = new ResizeObserver(position);
    observer.observe(dialog);
    observer.observe(view.dom);
    position();
    const ctl = new AbortController();
    for (const target of [window, window.visualViewport]) {
      for (const event of ['scroll', 'resize'])
        target?.addEventListener(event, position, { capture: true, signal: ctl.signal });
    }
    return () => {
      ctl.abort();
      observer.disconnect();
      dialog.close();
    };
  }, [link, view, from]);

  async function finish(insert) {
    const dialog = ref.current;
    if (!dialog?.open || dialog.dataset.closing) return;
    dialog.dataset.closing = 'true';
    if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
      await dialog.animate([{ opacity: 1 }, { opacity: 0 }], 150).finished.catch(() => {});
    }
    if (!dialog.isConnected || !dialog.open) return;
    const current = view.dom.isConnected && view.state.doc === link.doc;
    if (insert !== undefined && (!current || view.state.readOnly)) {
      delete dialog.dataset.closing;
      return setError('Texto alterado. Abra o link novamente.');
    }
    dialog.close();
    if (insert === undefined && current && !view.state.selection.eq(link.selection))
      view.dispatch({ selection: link.selection });
    onClose();
    if (insert !== undefined) replace(view, insert, from, to);
  }
  const close = () => finish();
  function apply(remove) {
    if (remove || valid) finish(remove ? link.title : raw);
  }

  return (
    <dialog
      ref={ref}
      className="dh-hyperlink"
      aria-label={editing ? 'Editar hiperlink' : 'Inserir hiperlink'}
      onCancel={(e) => {
        e.preventDefault();
        close();
      }}
      onKeyDown={(e) => {
        e.stopPropagation();
        if (e.key === 'Enter' && e.target.tagName === 'INPUT' && !e.nativeEvent.isComposing) {
          e.preventDefault();
          if (!e.repeat && !e.ctrlKey && !e.altKey && !e.metaKey) apply(false);
        }
      }}
    >
      <header>
        <Link2 size={16} />
        <strong>{editing ? 'Editar hiperlink' : 'Inserir hiperlink'}</strong>
        <button type="button" aria-label="Fechar hiperlink" onClick={close}>
          <X size={16} />
        </button>
      </header>
      <div>
        <label>
          Texto de exibição
          <input
            autoFocus
            value={title}
            placeholder="Como emitir uma NF-e"
            onChange={(e) => setTitle(e.target.value)}
          />
        </label>
        <label>
          URL
          <input
            type="text"
            inputMode="url"
            value={url}
            placeholder="https://..."
            onChange={(e) => setUrl(e.target.value)}
          />
        </label>
        <p role="alert">
          {error ||
            (title && !validTitle
              ? 'Use texto sem colchetes.'
              : url && !validUrl
                ? 'Informe uma URL HTTP ou HTTPS válida.'
                : title && url && !valid
                  ? 'Confira a formatação do link.'
                  : '')}
        </p>
      </div>
      <footer>
        <button
          type="button"
          disabled={!validUrl}
          onClick={() => window.open(url, '_blank', 'noopener,noreferrer')}
        >
          Testar link <ExternalLink size={16} />
        </button>
        {editing && (
          <button type="button" className="remove" onClick={() => apply(true)}>
            Remover link
          </button>
        )}
        <button type="button" onClick={close}>
          Cancelar
        </button>
        <button type="button" className="save" disabled={!valid} onClick={() => apply(false)}>
          Salvar
        </button>
      </footer>
    </dialog>
  );
}
