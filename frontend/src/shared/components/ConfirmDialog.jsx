import { useState, useRef } from 'react';
import PanelDialog from './PanelDialog';
import { Trash2, History, Clock } from 'lucide-react';

export default function ConfirmDialog({
  title,
  description,
  children,
  onConfirm,
  onDismiss,
  confirmText,
  onDiscard,
  discardText,
  danger = false,
  icon,
  wide,
}) {
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const running = useRef(false);
  const Icon = icon ?? (danger ? Trash2 : History);
  async function run(action) {
    if (running.current) return;
    running.current = true;
    setBusy(true);
    setError('');
    try {
      await action();
    } catch (e) {
      setError(e.message || 'Não foi possível concluir a ação.');
    } finally {
      running.current = false;
      setBusy(false);
    }
  }
  return (
    <PanelDialog {...{ title, description, danger, busy, onDismiss, wide }} icon={Icon}>
      {(close) => (
        <>
          {children}
          {error && (
            <p className="text-red-600 dark:text-red-300 mt-4" role="alert">
              {error}
            </p>
          )}
          <div className="dh-actions">
            {danger && (
              <button className="dh-btn" disabled={busy} onClick={close}>
                Cancelar
              </button>
            )}
            <button
              className={'dh-btn ' + (danger ? 'dh-delete' : 'dh-primary')}
              disabled={busy}
              onClick={() => run(onConfirm)}
            >
              <Icon size={20} />
              {busy ? 'Aguarde…' : confirmText}
            </button>
            {!danger && (
              <button className="dh-btn" disabled={busy} onClick={close}>
                <Clock size={20} />
                Recuperar depois
              </button>
            )}
            {onDiscard && (
              <button className="dh-btn dh-soft-delete" disabled={busy} onClick={() => run(onDiscard)}>
                <Trash2 size={20} />
                {discardText}
              </button>
            )}
          </div>
        </>
      )}
    </PanelDialog>
  );
}
