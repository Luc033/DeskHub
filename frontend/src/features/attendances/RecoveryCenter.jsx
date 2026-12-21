import { useState } from 'react';
import { History, X } from 'lucide-react';
import { recordId, clearDraft } from '../../lib/attendanceDraftStorage';
import { reconcile, resumed } from '../../lib/reconcile';
import RecoveryDialog from './RecoveryDialog';
import PanelDialog from '../../shared/components/PanelDialog';
export default function RecoveryCenter({ center: c, recover, launch }) {
  const [choice, pick] = useState(null);
  const count = c.items.length;
  if (!count) return null;
  const item = c.visible.length === 1 ? c.visible[0] : c.visible.find((x) => x.draft === choice);
  if (c.open && item)
    return (
      <RecoveryDialog
        key={item.draft.copyId || item.draft.draftId}
        {...item}
        onDismiss={() => {
          pick(null);
          c.select(null);
          c.show(false);
        }}
        onDiscard={() => {
          if (!clearDraft(item.draft)) {
            c.reload();
            return;
          }
          c.remove(item);
        }}
        onConfirm={async () => {
          const fresh = await reconcile(item.draft);
          if (!fresh || JSON.stringify(fresh.row) !== JSON.stringify(item.row)) {
            c.reload(recordId(item.draft));
            return;
          }
          const d = resumed(fresh);
          c.remove(item);
          pick(null);
          recover(d);
        }}
      />
    );
  if (c.open && c.visible.length)
    return (
      <PanelDialog
        icon={History}
        title="Recuperar atendimentos"
        onDismiss={() => {
          c.show(false);
          c.select(null);
        }}
      >
        {() => (
          <div className="space-y-2 mt-3">
            {c.visible.map((x) => (
              <button
                key={x.draft.copyId || x.draft.draftId}
                className="block w-full text-left border border-amber-400/40 rounded-xl p-3 text-sm hover:bg-amber-500/10 break-words"
                onClick={() => pick(x.draft)}
              >
                <strong>
                  {x.draft.attendanceType === 'phone' ? 'Ligação' : 'Ticket'} ·{' '}
                  {x.draft.form.clientName || 'Sem nome'}
                </strong>
                <p>{x.draft.form.descricao || 'Sem descrição'}</p>
                <small>
                  {new Date(x.draft.updatedAt).toLocaleString('pt-BR')} · {x.status}
                </small>
                <p className="underline">Recuperar ou descartar…</p>
              </button>
            ))}
          </div>
        )}
      </PanelDialog>
    );
  return (
    <div
      aria-hidden={c.hidden}
      inert={c.hidden}
      className={
        'overflow-hidden shrink-0 motion-safe:transition-all ' +
        (c.hidden
          ? 'max-h-0 opacity-0'
          : 'max-h-32 opacity-100 motion-safe:animate-in motion-safe:fade-in')
      }
    >
      <div className="flex items-center justify-center gap-2 px-3 py-1.5 bg-amber-50 border-b border-amber-200 text-amber-900 text-xs dark:bg-amber-950 dark:border-amber-800 dark:text-amber-100">
        <History size={16} className="shrink-0" />
        <strong>
          {count} {count === 1 ? 'atendimento pendente' : 'atendimentos pendentes'} de recuperação
        </strong>
        <span className="hidden md:inline">
          {count === 1 ? 'Você pode recuperá-lo' : 'Você pode recuperá-los'} a qualquer momento.
        </span>
        <button
          className="font-semibold px-2 py-1 bg-amber-500/15 rounded-md hover:bg-amber-500/30"
          onClick={launch}
        >
          Recuperar atendimento
        </button>
        <button aria-label="Ocultar recuperação" onClick={() => c.hide(true)}>
          <X size={16} />
        </button>
      </div>
    </div>
  );
}
