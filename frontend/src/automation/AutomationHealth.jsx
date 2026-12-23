import { useId, useRef, useState } from 'react';
import { motion as Motion, useReducedMotion } from 'motion/react';
import {
  Activity,
  Ban,
  ChevronDown,
  CircleAlert,
  CircleX,
  Clock,
  Database,
  Gauge,
  Hourglass,
  Info,
  Layers,
  Monitor,
  PauseCircle,
  Server,
  ShieldCheck,
  Timer,
  TrendingUp,
  TriangleAlert,
  Workflow,
  Zap,
} from 'lucide-react';
import { LoadingIndicator } from '../shared/components/LoadingIndicator';
import { AnchoredPopover } from '../shared/components/AnchoredPopover';
import { apiCall } from '../lib/api';
import { browserMetrics } from './runtime';
import { flowName } from './client';
import { summarize, topCosts, sumSamples } from './healthMetrics';
import './health.css';

const ms = (value) =>
  Number.isFinite(value) ? Math.round(value).toLocaleString('pt-BR') + ' ms' : null;
function Hint({ label, children }) {
  const anchor = useRef(null),
    id = useId();
  const [show, set] = useState(false);
  return (
    <span className="engine-hint" onMouseLeave={() => set(false)}>
      <button
        ref={anchor}
        type="button"
        aria-label={label}
        aria-describedby={show ? id : undefined}
        onMouseEnter={() => set(true)}
        onFocus={() => set(true)}
        onClick={() => set(true)}
        onBlur={() => set(false)}
      >
        <Info size={14} />
      </button>
      {show && (
        <AnchoredPopover
          role="tooltip"
          id={id}
          className="engine-help"
          anchor={anchor}
          placement="top"
          onDismiss={() => set(false)}
        >
          {children}
        </AnchoredPopover>
      )}
    </span>
  );
}

function Group({ icon, title, scope, children }) {
  const Icon = icon;
  return (
    <section className="engine-group">
      <header>
        <Icon size={19} />
        <div>
          <h4>{title}</h4>
          <small>{scope}</small>
        </div>
      </header>
      {children}
    </section>
  );
}
function Stat({ icon, label, value, tone, children }) {
  const Icon = icon;
  return (
    <div className="engine-stat" data-tone={tone && value > 0 ? tone : undefined}>
      <Icon size={15} />
      <span>
        {label}
        {children}
      </span>
      <strong>{value ?? '—'}</strong>
    </div>
  );
}
function Performance({ metrics }) {
  return (
    <div className="engine-times">
      <Stat icon={Workflow} label="Execuções" value={metrics?.total} />
      <Stat icon={Timer} label="Tempo médio" value={ms(metrics?.mean)} />
      <Stat icon={Gauge} label="Latência p95" value={ms(metrics?.p95)}>
        <Hint label="Como interpretar o p95">
          Tempo em que pelo menos 95% das execuções da amostra terminaram. Não é um limite de saúde.
        </Hint>
      </Stat>
      <Stat icon={Clock} label="Tempo máximo" value={ms(metrics?.max)} />
    </div>
  );
}
function Events({ metrics }) {
  return (
    <>
      <Stat label="Falhas" icon={CircleAlert} tone="error" value={metrics?.failed} />
      <Stat label="Tempos esgotados" icon={Hourglass} tone="warn" value={metrics?.timeout} />
      <Stat label="Limites atingidos" icon={Ban} tone="warn" value={metrics?.limit} />
      <Stat label="Cancelamentos" icon={CircleX} value={metrics?.cancelled} />
    </>
  );
}
function Resources({ server }) {
  const { rows, busy, capacity, peak, running } = server;
  const measured = Number.isFinite(busy) && capacity > 0;
  return (
    <Group title="Recursos e concorrência" icon={Layers} scope="Conta atual e leituras globais">
      <Stat icon={Zap} label="Em andamento" value={running} />
      <Stat icon={Database} label="Consultas lógicas" value={sumSamples(rows, 'queries')}>
        <Hint label="Contabilização de consultas">
          Consultas lógicas das concessões recentes desta conta. Uma consulta pode executar vários
          comandos SQL. O tempo de banco inclui a aquisição da conexão.
        </Hint>
      </Stat>
      <Stat icon={Timer} label="Tempo de banco" value={ms(sumSamples(rows, 'sqlMs'))} />
      {!rows?.length && <small>Sem amostras da conta</small>}
      <div className="engine-capacity">
        <Stat
          icon={Layers}
          label="Leituras globais"
          value={measured ? busy + ' / ' + capacity : 'Indisponível'}
        />
        <div>
          {measured && (
            <meter aria-label="Leituras globais simultâneas" min={0} max={capacity} value={busy} />
          )}
          <small>Pico {peak ?? 'indisponível'}</small>
        </div>
      </div>
    </Group>
  );
}
function EngineCards({ data }) {
  const { server, local, costly } = data;
  const metrics = summarize(local),
    account = summarize(server.rows);
  const scope = metrics ? 'Sessão atual do navegador' : 'Navegador - Sem amostras';
  return (
    <>
      <div className="engine-grid">
        <Group icon={TrendingUp} title="Desempenho da execução" scope={scope}>
          <Performance metrics={metrics} />
        </Group>
        <Group icon={TriangleAlert} title="Ocorrências" scope={scope}>
          <Events metrics={metrics} />
        </Group>
        <Resources server={server} />
        <Group
          icon={ShieldCheck}
          title="Proteções de execução"
          scope="Globais desde o início do servidor"
        >
          {server.counters ? (
            <>
              <Stat
                icon={Activity}
                label="Recusas por frequência"
                value={server.counters.frequency}
                tone="warn"
              />
              <Stat
                icon={Server}
                label="Recusas por saturação"
                value={server.counters.saturation}
                tone="warn"
              />
              <Stat
                icon={PauseCircle}
                label="Suspensões manuais"
                value={server.counters.suspended}
              />
            </>
          ) : (
            <small>Dados indisponíveis</small>
          )}
        </Group>
        <Group
          icon={Clock}
          title="Maior tempo ativo acumulado"
          scope="Soma por automação nesta sessão"
        >
          {costly.length ? (
            costly.map(([id, cost], i) => (
              <div className="engine-cost" key={id}>
                <Workflow size={17} />
                <div>
                  <strong>{flowName(id) || 'Automação sem nome disponível'}</strong>
                  <span>{ms(cost)}</span>
                </div>
                <Hint label={'Identificador da automação ' + (i + 1)}>ID técnico - {id}</Hint>
              </div>
            ))
          ) : (
            <span className="engine-empty">Sem amostras</span>
          )}
        </Group>
      </div>
      <details className="engine-account">
        <summary>
          <ChevronDown size={15} />
          <Monitor size={15} />
          Servidor - Concessões desta conta{' '}
          <small>
            {account
              ? account.total + (account.total === 1 ? ' registro' : ' registros')
              : 'Sem amostras'}
          </small>
        </summary>
        {account && (
          <div>
            <Performance metrics={account} />
            <div>
              <Events metrics={account} />
            </div>
          </div>
        )}
      </details>
    </>
  );
}

export default function AutomationHealth() {
  const [open, expand] = useState(false);
  const reduced = useReducedMotion();
  const region = useId();
  const request = useRef(0);
  const [data, set] = useState(null);
  const [saving, setSaving] = useState(false);
  const [message, inform] = useState('');
  async function toggle() {
    if (saving || !data?.server) return;
    setSaving(true);
    inform('');
    try {
      const { enabled, generation } = data.server;
      const response = await apiCall('/api/studio/runtime/control', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ enabled: !enabled, generation }),
        signal: AbortSignal.timeout(10000),
      });
      if (!response.ok) throw Error();
      if (enabled) window.dispatchEvent(new Event('deskhub:pause'));
      inform(
        enabled
          ? 'Automações suspensas para todos. Salvamento manual e automático preservados.'
          : 'Motor reativado. Eventos anteriores não serão repetidos.',
      );
    } catch {
      inform('Não foi possível confirmar a alteração. Confira o estado antes de tentar novamente.');
    } finally {
      await read();
      setSaving(false);
    }
  }
  async function read() {
    const current = ++request.current;
    set(null);
    try {
      const response = await apiCall('/api/studio/runtime/metrics');
      if (!response.ok) throw Error();
      const server = await response.json();
      if (current !== request.current) return;
      const local = browserMetrics();
      set({ server, local, costly: topCosts(local), at: new Date().toLocaleTimeString('pt-BR') });
    } catch {
      if (current === request.current) set({ error: true });
    }
  }
  const server = data?.server;
  return (
    <section className="engine-health">
      <div className="engine-head">
        <details
          onToggle={(e) => {
            const next = e.currentTarget.open;
            expand(next);
            if (next && !saving) {
              inform('');
              read();
            }
          }}
        >
          <summary aria-controls={region}>
            <ChevronDown size={17} />
            <Workflow size={22} />
            <h4>Motor de automações - Atividade recente</h4>
          </summary>
        </details>
        {open && typeof server?.enabled === 'boolean' && (
          <div className="engine-control">
            <small>Métricas às {data.at}</small>
            <Hint label="Abrangência da suspensão">
              A suspensão afeta todas as contas até a reativação ou reinicialização do servidor. O
              salvamento continua disponível.
            </Hint>
            <span data-enabled={server.enabled}>{server.enabled ? 'Ativo' : 'Suspenso'}</span>
            <button
              type="button"
              role="switch"
              aria-label="Motor de automações"
              aria-checked={server.enabled}
              disabled={saving}
              onClick={toggle}
            >
              <span />
            </button>
          </div>
        )}
      </div>
      <div id={region} hidden={!open}>
        {open && (
          <>
            {message && <p role="status">{message}</p>}
            {saving && <LoadingIndicator label="Atualizando motor de automações" />}
            {server ? (
              <Motion.div
                initial={reduced ? false : { opacity: 0, y: -3 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: reduced ? 0 : 0.16 }}
              >
                <EngineCards data={data} />
              </Motion.div>
            ) : data?.error ? (
              <p role="alert">
                Diagnóstico indisponível. <button onClick={read}>Tentar novamente</button>
              </p>
            ) : (
              !saving && <LoadingIndicator label="Consultando motor de automações" />
            )}
          </>
        )}
      </div>
    </section>
  );
}
