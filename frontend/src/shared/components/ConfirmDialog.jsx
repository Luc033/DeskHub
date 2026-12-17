import { useEffect, useRef, useState, useId } from 'react';

export default function ConfirmDialog({
  title,
  description,
  children,
  confirmText,
  cancelText,
  onConfirm,
  onCancel,
  onDismiss,
}) {
  const ref = useRef(null);
  const id = useId();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  useEffect(() => {
    const dialog = ref.current;
    const previous = document.activeElement;
    dialog.showModal();
    return () => {
      dialog.close();
      previous?.focus();
    };
  }, []);
  async function run(action) {
    if (busy) return;
    setBusy(true);
    try {
      await action();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <dialog
      ref={ref}
      aria-labelledby={id}
      aria-describedby={id + '-desc'}
      className="m-auto max-w-md rounded-2xl p-6 shadow-xl backdrop:bg-slate-950/60 dark:bg-slate-800 dark:text-white"
      onCancel={(e) => {
        e.preventDefault();
        if (!busy) onDismiss?.();
      }}
    >
      <h2 id={id} className="text-xl font-bold">
        {title}
      </h2>
      <p id={id + '-desc'} className="my-4 text-sm">
        {description}
      </p>
      {children}
      {error && (
        <p role="alert" className="text-red-500">
          {error}
        </p>
      )}
      <div className="flex gap-3 justify-end mt-5 text-sm">
        <button
          disabled={busy}
          className="bg-emerald-700 text-white px-4 py-2 rounded-lg"
          onClick={() => run(onConfirm)}
        >
          {confirmText}
        </button>
        <button disabled={busy} onClick={() => run(onCancel)}>
          {cancelText}
        </button>
      </div>
    </dialog>
  );
}
