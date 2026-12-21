import { Timer, CircleCheck, CircleAlert, X } from 'lucide-react';
import { resumeFlow } from './runtime';
const states = {
  queued: 'Na fila',
  completed: 'Concluída',
  running: 'Executando',
  io: 'Consultando',
  waiting: 'Aguardando',
  confirm: 'Confirmar',
  paused: 'Motor suspenso',
  contract: 'Atualização necessária',
  duplicate: 'Evento repetido',
  frequency: 'Muitos disparos',
  failed: 'Falha',
  limit: 'Limite atingido',
  timeout: 'Tempo esgotado',
  blocked: 'Pausada',
  cancelled: 'Cancelada',
  stale: 'Edição preservada',
};
export default function RunStatus({ auto }) {
  const p = auto.progress;
  if (!p || !states[p.state] || (p.state === 'completed' && !p.node)) return null;
  const busy = ['queued', 'waiting', 'confirm', 'io', 'running'].includes(p.state);
  const title = [states[p.state], p.node && 'Bloco ' + p.node, p.detail]
    .filter(Boolean)
    .join(' · ');
  return (
    <span className="flex min-w-0 items-center gap-1 text-xs" role="status">
      <button
        type="button"
        className="dh-trigger"
        aria-label={title}
        title={title}
        onClick={p.accept}
      >
        {busy ? (
          <Timer size={15} />
        ) : p.state === 'completed' ? (
          <CircleCheck size={15} />
        ) : (
          <CircleAlert size={15} />
        )}
        <span className={p.accept ? 'truncate' : 'max-md:sr-only'}>
          {p.accept ? p.detail : states[p.state]}
        </span>
      </button>
      {p.key && (
        <button
          type="button"
          className="dh-trigger"
          onClick={() => {
            resumeFlow(p.key);
            auto.clearProgress();
          }}
        >
          Reativar
        </button>
      )}
      <button
        type="button"
        className="dh-trigger"
        aria-label={busy ? 'Cancelar automação' : 'Dispensar aviso'}
        onClick={busy ? auto.cancel : auto.clearProgress}
      >
        <X size={14} />
      </button>
    </span>
  );
}
