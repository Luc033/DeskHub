import { createElement, useEffect, useRef, useState } from 'react';
import {
  Search,
  CircleCheck,
  X,
  ShieldAlert,
  RefreshCw,
  Undo2,
  Unlink,
  Check,
  Bot,
  Play,
  Settings,
  ChevronDown,
} from 'lucide-react';
import { LoadingIndicator } from '../shared/components/LoadingIndicator';
import { AnchoredPopover } from '../shared/components/AnchoredPopover';
import MotionIcon from './MotionIcon';
import { triggers, dataKinds, fields, modes, hubProperties } from './engine';
import { resumeFlow } from './runtime';
const states = {
  linked: ['Vínculo ativo', 'ok'],
  queued: ['Na fila', 'info'],
  running: ['Executando', 'teal'],
  io: ['Consultando', 'teal'],
  waiting: ['Aguardando intervalo', 'info'],
  fill: ['Aguardando preenchimento', 'info'],
  pending: ['Vínculo pendente', 'warn'],
  confirm: ['Confirmação necessária', 'warn'],
  completed: ['Concluída', 'ok'],
  paused: ['Motor suspenso', 'warn'],
  contract: ['Atualização necessária', 'warn'],
  duplicate: ['Evento repetido', 'warn'],
  frequency: ['Muitos disparos', 'warn'],
  failed: ['Falha na execução', 'error'],
  limit: ['Limite atingido', 'error'],
  timeout: ['Tempo esgotado', 'error'],
  blocked: ['Suspensa temporariamente', 'warn'],
  cancelled: ['Cancelada', 'neutral'],
  stale: ['Edição preservada', 'warn'],
};
function Approval({ title, detach, approve, cancel }) {
  const ref = useRef(null);
  useEffect(() => {
    const el = ref.current;
    el.showModal();
    return () => el.close();
  }, []);
  return (
    <dialog
      className="dh-approval"
      ref={ref}
      aria-label={title}
      onCancel={(e) => {
        e.preventDefault();
        cancel();
      }}
      onKeyDown={(e) => e.stopPropagation()}
    >
      <ShieldAlert size={30} className="text-amber-600" />
      <h3>{title}</h3>
      <p>
        {detach
          ? 'Os valores disponíveis serão mantidos como texto. Os trechos sem valor ficarão vazios e deixarão de ser atualizados.'
          : 'A automação vai substituir o conteúdo atual pelo conteúdo definido no fluxo. As edições anteriores nesse campo serão substituídas.'}
      </p>
      <div className="flex justify-end gap-2 flex-wrap">
        <button type="button" className="dh-trigger" onClick={cancel}>
          Cancelar
        </button>
        <button type="button" className="dh-trigger" onClick={approve}>
          <Check size={16} />
          {detach ? 'Desvincular' : 'Substituir conteúdo'}
        </button>
      </div>
    </dialog>
  );
}
const tips = {
  linked: 'Vinculada',
  queued: 'Fila',
  running: 'Executando',
  io: 'Consultando',
  waiting: 'Aguardando',
  fill: 'Preenchimento',
  pending: 'Pendente',
  confirm: 'Confirmação',
  completed: 'Concluída',
  paused: 'Suspensa',
  contract: 'Atualização',
  duplicate: 'Repetida',
  frequency: 'Frequência',
  failed: 'Falha',
  limit: 'Limitada',
  timeout: 'Expirada',
  blocked: 'Suspensa',
  cancelled: 'Cancelada',
  stale: 'Preservada',
};
const recovery = {
  fill: 'Preencha o campo e pressione Tab.',
  pending: 'Confirme a alteração ou recalcule o vínculo.',
  timeout: 'O tempo disponível terminou. Verifique a conexão e tente novamente.',
  limit: 'O fluxo excedeu os recursos disponíveis. Reduza os passos ou o volume de dados.',
  failed: 'Revise os dados de entrada e os cadastros do Hub antes de tentar novamente.',
  blocked: 'Falhas repetidas. Revise o fluxo antes de reativá-lo.',
  paused: 'O administrador suspendeu o motor de automações.',
  contract: 'Atualize a página para carregar a versão compatível.',
  duplicate: 'O evento já foi processado.',
  frequency: 'Aguarde antes de executar novamente.',
  stale: 'Revise as alterações e repita a operação no atendimento ativo.',
};

function presentation(auto) {
  const p = auto.progress,
    d = auto.meta.dynamic;
  const busy = ['queued', 'waiting', 'confirm', 'io', 'running'].includes(p?.state);
  const catalog = !p?.flow && ['load', 'create'].includes(p?.trigger);
  const waiting =
    auto.stale && d?.source === null && p?.state === 'completed' && p.node === d.entry;
  let state = p?.state;
  if ((catalog && busy) || (state === 'completed' && !p.node)) state = null;
  if (!state || state === 'completed') {
    if (auto.stale) state = waiting ? 'fill' : 'pending';
    else if (!state && d) state = 'linked';
  }
  if (state && !Object.hasOwn(states, state)) state = 'failed';
  return {
    state,
    busy,
    communication: /servidor indisponível|falha de comunicação/i.test(p?.detail || ''),
  };
}
function useIndicatorVisibility(ref) {
  useEffect(() => {
    const target = ref.current;
    let visible = true;
    const sync = () => target.toggleAttribute('data-paused', document.hidden || !visible);
    const observer = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      sync();
    });
    observer.observe(target);
    document.addEventListener('visibilitychange', sync);
    sync();
    return () => {
      observer.disconnect();
      document.removeEventListener('visibilitychange', sync);
    };
  }, [ref]);
}

function StatusIcon({ state }) {
  if (!['running', 'io', 'completed'].includes(state)) return <MotionIcon state={state} />;
  const Icon = state === 'io' ? Search : CircleCheck;
  return (
    <span className="dh-dot-mark">
      {state === 'running' ? (
        <LoadingIndicator label="" size="xs" tone="inherit" />
      ) : (
        <Icon size={13} strokeWidth={2.5} aria-hidden />
      )}
    </span>
  );
}

export function StatusBadge({ state, children }) {
  const badge = useRef(null);
  useIndicatorVisibility(badge);
  const [label, tone] = states[state];
  return (
    <div ref={badge} className="dh-current" data-tone={tone} data-run-state={state}>
      <span className="dh-badge-icon" aria-hidden>
        <StatusIcon key={state} state={state} />
      </span>
      {children ?? label}
    </div>
  );
}

function Item({ icon: Icon, children, action }) {
  return (
    <button type="button" onClick={action}>
      {createElement(Icon, { size: 16 })}
      <span>{children}</span>
    </button>
  );
}

function blockDescription(flow, id) {
  const node = flow?.nodes?.find((n) => n.id === id);
  if (!node) return 'Etapa sem descrição disponível';
  if (node.kind === 'lookup') {
    const labels = hubProperties(node.entity);
    const results = [
      ...new Set((node.results || []).map((r) => labels[r.property]).filter(Boolean)),
    ];
    return (
      'Consultar Hub - ' +
      (node.entity || 'Item') +
      (results.length ? ' (' + results.join(', ') + ')' : '')
    );
  }
  const action =
    node.kind === 'if'
      ? 'Verificar condição'
      : node.kind === 'action'
        ? modes[node.mode]
        : dataKinds[node.kind];
  return [action || 'Etapa da automação', fields[node.field], node.name]
    .filter(Boolean)
    .join(' - ');
}

function Central({ auto, type, manage, close, detach }) {
  const { state, busy, communication } = presentation(auto);
  const p = auto.progress,
    d = auto.meta.dynamic;
  const flows = auto.lib.flows
    .map((x) => x.live)
    .filter((f) => f && ['both', type].includes(f.type));
  const manual = flows.filter((f) => f.trigger === 'manual');
  const owner = d && flows.find((f) => f.id === d.flow);
  const separate = d && p?.flow && p.flow !== d.flow;
  const flow = flows.find((f) => f.id === (p?.flow || d?.flow));
  const ids = new Set(d?.values?.map((v) => v.id));
  const names = auto.lib.vars.filter((v) => ids.has(v.id)).map((v) => v.label || v.name);
  const loading = auto.status === 'loading';
  const unavailable = state === 'paused' || state === 'contract';
  const act = (fn) => () => {
    close();
    fn();
  };
  const message = communication
    ? 'Sem comunicação com o servidor. Verifique a conexão.'
    : recovery[state];
  const catalogError = !auto.lib.version && auto.status === 'failed';
  const pending = auto.stale && !['fill', 'pending'].includes(state);
  return (
    <>
      {(state || d || auto.undo) && (
        <section>
          <h3>Automação atual</h3>
          {flow && <strong>{flow.name}</strong>}
          {triggers[flow?.trigger || p?.trigger] && (
            <small>{triggers[flow?.trigger || p.trigger]}</small>
          )}
          {state && <StatusBadge state={state} />}
          {separate && (
            <div>
              <strong>Vínculo anterior</strong> - {owner?.name || 'Automação vinculada'}
            </div>
          )}
          {pending && <StatusBadge state="pending" />}
          {state && (
            <details>
              <summary>Detalhes da execução</summary>
              {p?.node && (
                <div>
                  <strong>Bloco</strong> - {blockDescription(flow, p.node)}
                </div>
              )}
              {p?.flow && Number.isFinite(p.elapsedMs) && (
                <div>
                  <strong>{busy ? 'Tempo até esta etapa' : 'Duração'}</strong> - {p.elapsedMs} ms
                </div>
              )}
              {names.length > 0 && (
                <div>
                  <strong>Variáveis {separate ? 'do vínculo anterior' : 'vinculadas'}</strong> -{' '}
                  {names.join(', ')}
                </div>
              )}
              {state === 'failed' && !communication && (
                <div>
                  {/duplicad/i.test(p?.detail)
                    ? 'Comando duplicado no Hub.'
                    : /nenhuma correspondência/i.test(p?.detail)
                      ? 'Nenhuma correspondência no Hub.'
                      : 'Não foi possível concluir a operação.'}
                </div>
              )}
              {message && <div>{message}</div>}
              {pending && <div>{recovery.pending}</div>}
            </details>
          )}
          {busy && !p.accept && (
            <Item icon={X} action={act(auto.cancel)}>
              Cancelar execução
            </Item>
          )}
          {p?.key && (
            <Item
              icon={RefreshCw}
              action={act(() => {
                resumeFlow(p.key);
                auto.clearProgress();
              })}
            >
              Reativar
            </Item>
          )}
          {!loading && !busy && (
            <>
              {d?.field && !unavailable && !(p?.key && !separate) && (
                <Item icon={RefreshCw} action={act(() => auto.execute('confirm', d.field))}>
                  Recalcular
                </Item>
              )}
              {auto.undo && (
                <Item icon={Undo2} action={act(auto.revert)}>
                  {auto.undo.plain ? 'Desfazer' : 'Desfazer automação'}
                </Item>
              )}
              {d && auto.lib.version && (
                <Item icon={Unlink} action={act(detach)}>
                  Desvincular
                </Item>
              )}
            </>
          )}
        </section>
      )}
      <section>
        <h3>Automações manuais</h3>
        {unavailable ? (
          <p>{message}</p>
        ) : communication ? (
          <p role="alert">{message}</p>
        ) : catalogError ? (
          <p role="alert">Falha ao carregar as automações.</p>
        ) : !auto.lib.version && loading ? (
          <LoadingIndicator label="Consultando automações" />
        ) : !manual.length ? (
          <p>Nenhuma automação manual disponível.</p>
        ) : busy || loading ? (
          <p>Aguarde a execução em andamento.</p>
        ) : (
          manual.map((f) =>
            p?.key && f.id === p.flow ? (
              <p key={f.id}>{f.name} - Suspensa</p>
            ) : (
              <Item key={f.id} icon={Play} action={act(() => auto.execute('manual', f.id))}>
                {f.name}
                {f.description && <small>{f.description}</small>}
              </Item>
            ),
          )
        )}
      </section>
      <Item icon={Settings} action={act(manage)}>
        Gerenciar automações
      </Item>
    </>
  );
}

export default function RunStatus({ auto, type, change, manage }) {
  const [detach, setDetach] = useState(false);
  const [menu, setMenu] = useState(null);
  const [tip, setTip] = useState(false);
  const button = useRef(null),
    dot = useRef(null);
  const { state } = presentation(auto);
  const p = auto.progress;
  const label = state ? states[state][0] : '';
  useEffect(() => () => change(false), [change]);
  useIndicatorVisibility(button);
  function toggle(open, keyboard = false) {
    setTip(false);
    setMenu(open ? { keyboard } : null);
    change(open);
  }
  const close = () => toggle(false);
  return (
    <>
      <button
        type="button"
        ref={button}
        className="dh-trigger dh-bot"
        aria-label="Automações"
        aria-description={label || undefined}
        aria-haspopup="dialog"
        aria-expanded={!!menu}
        data-run-state={state}
        data-linked={!!auto.meta.dynamic}
        data-busy={auto.status === 'loading'}
        onMouseDown={(e) => e.preventDefault()}
        onClick={(e) => toggle(!menu, e.detail === 0)}
        onFocus={(e) => setTip(e.target.matches(':focus-visible'))}
        onBlur={() => setTip(false)}
        onKeyDown={(e) => {
          if (e.key === 'ArrowDown') {
            e.preventDefault();
            toggle(true, true);
          }
        }}
      >
        <Bot size={17} />
        <span className="dh-bot-label">Automações</span>
        <ChevronDown size={14} />
        {state && (
          <span
            ref={dot}
            className="dh-dot"
            data-tone={states[state][1]}
            aria-hidden
            onMouseEnter={() => setTip(true)}
            onMouseLeave={() => setTip(false)}
          >
            <StatusIcon key={state} state={state} />
          </span>
        )}
      </button>
      <span className="sr-only" role="status">
        {label}
      </span>
      {tip && state && !menu && !p?.accept && (
        <AnchoredPopover
          anchor={dot}
          placement="top"
          role="tooltip"
          className="dh-run-tip"
          onDismiss={() => setTip(false)}
        >
          {tips[state]}
        </AnchoredPopover>
      )}
      {menu && !p?.accept && (
        <AnchoredPopover
          anchor={button}
          placement="bottom-end"
          role="dialog"
          aria-label="Central de automações"
          className="dh-menu dh-central"
          focus={menu.keyboard}
          onDismiss={close}
          onKeyDown={(e) => e.stopPropagation()}
          onMouseDown={(e) => e.preventDefault()}
          onClick={(e) => e.stopPropagation()}
        >
          <Central {...{ auto, type, manage, close }} detach={() => setDetach(true)} />
        </AnchoredPopover>
      )}
      {p?.accept && <Approval title={p.detail} approve={p.accept} cancel={auto.cancel} />}
      {detach && auto.meta.dynamic && (
        <Approval
          detach
          title="Desvincular resultados?"
          cancel={() => setDetach(false)}
          approve={() => {
            setDetach(false);
            auto.detach();
          }}
        />
      )}
    </>
  );
}
