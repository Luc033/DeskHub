import { AnchoredPopover } from './shared/components/AnchoredPopover';
import { LoadingIndicator } from './shared/components/LoadingIndicator';
import { useRef, useState } from 'react';
import { CheckCircle, Clock, WifiOff, GitCompare, CircleAlert } from 'lucide-react';
function detail(error) {
  if (/QuotaExceeded|storage|localStorage|cota|armazenamento/i.test(error))
    return 'Não foi possível confirmar a cópia local. Copie o texto antes de sair.';
  if (
    /^(Conflito de rascunho|Atendimento (alterado|finalizado)|Cadastro indisponível|Preencha a tratativa|Não foi possível confirmar a cópia|Sessão (alterada|expirada)|Servidor indisponível|Tempo esgotado|Falha ao salvar atendimento)/.test(
      error,
    )
  )
    return error;
  return 'Gravação não confirmada. Guarde o texto antes de sair.';
}
export default function SaveStatus({
  state,
  error,
  busy,
  finishing,
  finalized,
  onKeep,
  onResolve,
  onRetry,
}) {
  const [expanded, setExpanded] = useState(null);
  const trigger = useRef(null);
  if (finalized && !error) return null;
  const conflict = /conflito|alterado|outra aba/i.test(error);
  const offline = /servidor indisponível|conexão|tempo esgotado/i.test(error) && !conflict;
  const working = busy || (state === 'Salvando…' && !error);
  const retryable =
    offline || /Falha ao salvar atendimento|QuotaExceeded|storage|cota|armazenamento/i.test(error);
  const saved = !error && !busy && state === 'Salvo';
  const Icon = saved
    ? CheckCircle
    : conflict
      ? GitCompare
      : offline
        ? WifiOff
        : error
          ? CircleAlert
          : Clock;
  const label = busy
    ? finishing
      ? 'Finalizando…'
      : 'Salvando…'
    : !error
      ? state
      : finalized
        ? 'Falha na cópia'
        : conflict
          ? 'Conflito de edição'
          : offline
            ? 'Sem conexão'
            : /sessão/i.test(error)
              ? 'Sessão inválida'
              : /Preencha/.test(error)
                ? 'Revise os campos'
                : 'Falha ao salvar';
  if (!label) return null;
  const color = working
    ? 'text-sky-600'
    : saved
      ? 'text-teal-600'
      : error && !conflict && !offline
        ? 'text-red-500'
        : 'text-amber-600';
  const failed = error && !busy;
  const key = failed ? error : label;
  const open = expanded === key;
  return (
    <div
      className="ws-save-status"
      role={failed ? 'alert' : 'status'}
      aria-atomic="true"
      onMouseLeave={(e) => {
        if (!e.currentTarget.contains(document.activeElement)) setExpanded(null);
      }}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget)) setExpanded(null);
      }}
      onKeyDown={(e) => {
        if (e.key === 'Escape' && open) {
          e.stopPropagation();
          trigger.current.focus();
          setExpanded(null);
        }
      }}
    >
      <button
        ref={trigger}
        type="button"
        className={'ws-save-trigger text-xs font-semibold ' + color}
        aria-label={label}
        aria-expanded={open}
        aria-controls={open ? 'save-detail' : undefined}
        aria-describedby={open && failed ? 'save-message' : undefined}
        onPointerEnter={(e) => {
          if (e.pointerType === 'mouse') setExpanded(key);
        }}
        onFocus={() => setExpanded(key)}
        onClick={() => setExpanded(key)}
      >
        {working ? <LoadingIndicator size="xs" tone="inherit" label="" /> : <Icon size={15} />}
        <span className="truncate">{label}</span>
      </button>
      {open && (
        <AnchoredPopover
          anchor={trigger}
          placement="bottom-end"
          onDismiss={() => setExpanded(null)}
          id="save-detail"
          className="dh-save-detail"
          role={failed ? 'group' : 'tooltip'}
          aria-label={label}
        >
          <strong>{label}</strong>
          {failed && (
            <>
              <p id="save-message">
                {detail(error)}{' '}
                {!finalized &&
                  (conflict
                    ? 'Compare as versões antes de escolher qual manter. A comparação não sobrescreve os dados.'
                    : offline
                      ? 'Confira sua conexão. Reenviar salva o rascunho sem finalizar o atendimento.'
                      : '')}
              </p>
              {!finalized && (
                <>
                  {(conflict || retryable) && (
                    <button
                      type="button"
                      className="font-semibold underline"
                      onClick={conflict ? onResolve : onRetry}
                    >
                      {conflict ? 'Resolver conflito' : 'Tentar novamente'}
                    </button>
                  )}
                  <button type="button" className="underline" onClick={onKeep}>
                    Manter rascunho e sair
                  </button>
                </>
              )}
            </>
          )}
        </AnchoredPopover>
      )}
    </div>
  );
}
