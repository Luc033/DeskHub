import { useEffect, useId, useRef, useState } from 'react';
import { X } from 'lucide-react';

export default function PanelDialog({
  title,
  description,
  icon,
  danger,
  busy,
  onDismiss,
  children,
  wide = false,
}) {
  const Icon = icon;
  const dialog = useRef(null);
  const id = useId();
  const [closing, setClosing] = useState(false);
  useEffect(() => {
    const node = dialog.current;
    const previous = document.activeElement;
    node.showModal();
    node.querySelector('[data-initial]')?.focus({ preventScroll: true });
    return () => {
      node.close();
      previous?.focus({ preventScroll: true });
    };
  }, []);
  useEffect(() => {
    if (!closing) return;
    const timer = setTimeout(
      onDismiss,
      matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 160,
    );
    return () => clearTimeout(timer);
  }, [closing, onDismiss]);
  function close() {
    if (!busy) setClosing(true);
  }
  return (
    <dialog
      ref={dialog}
      aria-labelledby={id}
      aria-describedby={id + '-desc'}
      aria-busy={busy}
      className={
        'dh dh-panel ' +
        (wide ? 'dh-wide ' : '') +
        (closing ? 'dh-closing ' : '') +
        (danger ? 'dh-danger' : '')
      }
      onCancel={(e) => {
        e.preventDefault();
        close();
      }}
    >
      <div
        onClickCapture={(e) => {
          if (closing) e.stopPropagation();
        }}
      >
        <button type="button" className="dh-close" aria-label="Fechar" disabled={busy} onClick={close}>
          <X />
        </button>
        <header className="dh-heading">
          <span className="dh-symbol">
            <Icon size={wide ? 30 : 40} />
          </span>
          <div>
            <h2 id={id}>{title}</h2>
            <p id={id + '-desc'}>{description}</p>
          </div>
        </header>
        {children(close)}
      </div>
    </dialog>
  );
}
