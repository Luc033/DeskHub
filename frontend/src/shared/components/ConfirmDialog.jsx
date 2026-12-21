import { LoadingIndicator } from './LoadingIndicator';
import { useState, useRef } from 'react';
import PanelDialog from './PanelDialog';
import { Trash2, History, Clock, AlertTriangle, CheckCircle2, Info } from 'lucide-react';

export default function ConfirmDialog({
  title,
  description,
  children,
  onConfirm,
  onDismiss,
  confirmText,
  onDiscard,
  discardText,
  variant = onDiscard ? 'recovery' : 'default',
  danger = variant === 'danger',
  disabled = false,
  cancelText = variant === 'recovery' ? 'Recuperar depois' : 'Cancelar',
  actions,
  icon,
  wide,
}) {
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const running = useRef(false);
  const Icon =
    icon ??
    (danger
      ? Trash2
      : ({ warning: AlertTriangle, success: CheckCircle2, recovery: History }[variant] ?? Info));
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
            {actions ? (
              actions({ close, run, busy })
            ) : (
              <>
                {danger && (
                  <button className="dh-btn" data-initial disabled={busy} onClick={close}>
                    Cancelar
                  </button>
                )}
                <button
                  className={'dh-btn ' + (danger ? 'dh-delete' : 'dh-primary')}
                  disabled={busy || disabled}
                  onClick={() => run(onConfirm)}
                >
                  {busy ? <LoadingIndicator tone="inherit" label="Confirmando" /> : <Icon size={20} />}
                  {confirmText}
                </button>
                {!danger && (
                  <button className="dh-btn" data-initial disabled={busy} onClick={close}>
                    <Clock size={20} />
                    {cancelText}
                  </button>
                )}
                {onDiscard && (
                  <button
                    className="dh-btn dh-soft-delete"
                    disabled={busy}
                    onClick={() => run(onDiscard)}
                  >
                    <Trash2 size={20} />
                    {discardText}
                  </button>
                )}
              </>
            )}
          </div>
        </>
      )}
    </PanelDialog>
  );
}
