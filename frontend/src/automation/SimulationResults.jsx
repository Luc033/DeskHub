import { useState, createElement } from 'react';
import {
  Workflow,
  Timer,
  Database,
  Layers,
  LocateFixed,
  ArrowRight,
  ChevronDown,
  GitCompareArrows,
  Braces,
  User,
  FileText,
  Building2,
  Ticket,
  MessageSquare,
  NotebookPen,
  Info,
  Filter,
  Pencil,
  Pause,
  Search,
  Octagon,
  Scissors,
  GitBranch,
  WandSparkles,
  CircleCheck,
  CircleMinus,
  TriangleAlert,
  ChevronsUpDown,
  LogIn,
  LogOut,
  Network,
} from 'lucide-react';
import { fields, modes, dataKinds, catalog, tokenFor, limits } from './engine';
import { StatusBadge } from './RunStatus';
import { Switch } from './Controls';
import { parseFormatting, safeUrl } from '../features/attendances/editor/formattingParser';

const icons = {
  action: Pencil,
  if: Filter,
  delay: Timer,
  extract: Scissors,
  lookup: Search,
  stop: Octagon,
  assign: Braces,
  transform: WandSparkles,
  switch: GitBranch,
  await: Pause,
};
const fieldIcons = {
  clientName: User,
  descricao: FileText,
  cnpj: Building2,
  ticket: Ticket,
  tratativa: MessageSquare,
  notes: NotebookPen,
};
const name = (n) =>
  modes[n?.mode] || dataKinds[n?.kind] || (n?.kind === 'if' ? 'Condição' : 'Início');
const labels = {
  success: 'Concluída',
  skipped: 'Ignorada',
  fallback: 'Alternativa',
  absent: 'Ausente',
  error: 'Falhou',
  waiting: 'Pendente',
  stop: 'Interrompida',
};
const empty = (v) => v === '' || v == null;
const display = (v) =>
  typeof v === 'boolean' ? (v ? 'Sim' : 'Não') : empty(v) ? 'Sem valor' : String(v);
function Formatted({ text }) {
  const tokens = parseFormatting(text);
  let index = 0;
  function render(start, end, depth) {
    const out = [];
    while (index < tokens.length && tokens[index].from < end) {
      const t = tokens[index++];
      if (t.from < start || t.to > end) continue;
      out.push(text.slice(start, t.from));
      const tag = { bold: 'strong', italic: 'em', code: 'code', heading: 'strong' }[t.kind];
      if (t.kind === 'link' && safeUrl(t.url))
        out.push(
          <a key={t.from} href={t.url} target="_blank" rel="noopener noreferrer">
            {t.title}
          </a>,
        );
      else if (tag && depth < 4)
        out.push(createElement(tag, { key: t.from }, render(t.start, t.end, depth + 1)));
      else out.push(text.slice(t.from, t.to));
      start = t.to;
    }
    out.push(text.slice(start, end));
    return out;
  }
  return render(0, text.length, 0);
}
function Value({ value, format = false, blank = 'Sem valor' }) {
  const [expanded, toggle] = useState(false);
  if (empty(value)) return <span className="sim-muted">{blank}</span>;
  const text = display(value);
  const long = format ? text.length > 500 : text.length > 110 || /\n/.test(text);
  return (
    <div className="sim-value">
      {long && !expanded ? (
        text.slice(0, format ? 280 : 100) + '…'
      ) : format ? (
        <Formatted text={text} />
      ) : (
        text
      )}
      {long && (
        <button className="sim-more" aria-expanded={expanded} onClick={() => toggle(!expanded)}>
          {expanded ? 'Recolher' : 'Ver tudo'}
          <ChevronDown size={13} />
        </button>
      )}
    </div>
  );
}
function Line({ label, children, icon: Icon }) {
  return (
    <div className="sim-line">
      <b>
        {Icon && <Icon size={14} />}
        {label}
      </b>
      <div>{children}</div>
    </div>
  );
}
function Fold({ title, children, open = false }) {
  return (
    <details open={open} className="sim-fold">
      <summary>
        {title}
        <ChevronDown size={15} />
      </summary>
      {children}
    </details>
  );
}
function status(test) {
  if (test.error || test.trace.some((t) => t.state === 'error'))
    return (
      {
        timeout: ['timeout', 'Tempo esgotado'],
        limit: ['limit', 'Limite atingido'],
        cancelled: ['cancelled', 'Simulação cancelada'],
      }[test.code] || ['failed', 'Falha na execução']
    );
  if (test.trace.some((t) => t.result === 'Aguardando confirmação'))
    return ['confirm', 'Aguardando confirmação'];
  if (
    test.warnings?.length ||
    test.trace.some(
      (t) =>
        ['absent', 'fallback'].includes(t.state) ||
        t.result === 'Interrompido' ||
        t.results?.some((r) => r.missing),
    )
  )
    return ['pending', 'Resultado parcial'];
  return ['completed', 'Simulação concluída'];
}
function Metrics({ usage }) {
  if (!usage) return null;
  const size =
    usage.bytes < 1024
      ? usage.bytes + ' B'
      : (usage.bytes / 1024).toLocaleString('pt-BR', { maximumFractionDigits: 2 }) + ' KiB';
  return (
    <div className="sim-metrics">
      {[
        [Workflow, 'Passos executados', usage.steps],
        [Timer, 'Espera virtual', usage.wait + ' ms'],
        [Database, 'Volume lógico', size],
      ].map(([Icon, label, value]) => (
        <div key={label}>
          {createElement(Icon, { size: 18 })}
          <span>{label}</span>
          <strong>{value}</strong>
        </div>
      ))}
    </div>
  );
}
function Timeline({ test, locate, stale }) {
  const { trace, lib, flow } = test;
  const [open, set] = useState(
    () => new Set(trace.flatMap((t, i) => (t.state === 'error' ? [i] : []))),
  );
  const all = open.size === trace.length;
  const vars = catalog(lib.vars);
  const slot = (id) => vars.find((v) => v.id === id)?.name;
  if (!trace.length) return null;
  return (
    <>
      <div className="sim-row">
        <h3>
          <Layers size={17} />
          Execução da automação
        </h3>
        <button
          className="sim-more"
          onClick={() => set(new Set(all ? [] : trace.map((_, i) => i)))}
        >
          <ChevronsUpDown size={14} />
          {all ? 'Recolher todas' : 'Expandir todas'}
        </button>
      </div>
      <ol className="sim-track">
        {trace.map((t, i) => {
          const primary = t.flowId === flow.id;
          const owner = primary ? flow : lib.flows.find((f) => f.live?.id === t.flowId)?.live;
          const n = owner?.nodes.find((x) => x.id === t.node);
          const Icon = icons[n?.kind] || Workflow;
          const state =
            t.state === 'error'
              ? 'error'
              : n?.kind === 'await' && t.result === 'Aguardando confirmação'
                ? 'waiting'
                : n?.kind === 'stop'
                  ? 'stop'
                  : t.state || 'success';
          const deps = [
            ...new Set(t.dependencies || n?.parts?.map((p) => p.ref).filter(Boolean) || []),
          ];
          const dependency = (id) =>
            fields[id] ||
            slot(id) ||
            lib.hub.find((h) => h.id === id)?.title ||
            owner?.nodes.find((x) => x.id === id)?.name ||
            'Saída anterior';
          const expanded = open.has(i);
          return (
            <li key={i} data-state={state} className="sim-step">
              <button
                aria-expanded={expanded}
                onClick={() => {
                  const next = new Set(open);
                  if (expanded) next.delete(i);
                  else next.add(i);
                  set(next);
                }}
              >
                <span className="sim-count">{i + 1}</span>
                <Icon size={16} />
                <span>
                  <b>{name(n)}</b>
                  <small>
                    {[!primary && t.flow, fields[n?.field] || n?.name]
                      .filter(Boolean)
                      .join(' - ') || t.result}
                  </small>
                </span>
                <span className="sim-pill">{labels[state]}</span>
                <ChevronDown size={15} />
              </button>
              {expanded && (
                <div className="sim-detail">
                  <Line label="Estado">{state === 'error' ? labels.error : t.result}</Line>
                  {t.input !== undefined && (
                    <Line label="Entrada" icon={LogIn}>
                      <Value value={n?.kind === 'await' ? fields[t.input] : t.input} />
                    </Line>
                  )}
                  {!!deps.length && (
                    <Line label="Dependências" icon={Network}>
                      {deps.map(dependency).join(', ')}
                    </Line>
                  )}
                  {t.output !== undefined && !t.results && (
                    <Line label="Saída" icon={LogOut}>
                      <Value value={t.output} format />
                    </Line>
                  )}
                  {t.ports && n?.kind === 'lookup' && (
                    <>
                      <Line label="Encontrado">{display(t.ports.found)}</Line>
                      {t.ports.command && <Line label="Comando">{t.ports.command}</Line>}
                      {t.ports.item && <Line label="Item">{dependency(t.ports.item)}</Line>}
                    </>
                  )}
                  {t.results?.map((r) => (
                    <Line key={r.name} label={r.property + ' - ' + r.name}>
                      {r.missing && (
                        <small>{empty(r.value) ? 'Ausente' : 'Valor alternativo'}</small>
                      )}
                      <Value value={r.value} />
                      <small>
                        {slot(r.slot) ? 'Publicado em ' + slot(r.slot) : 'Somente nesta execução'}
                      </small>
                    </Line>
                  ))}
                  {slot(n?.slot) && !t.results && <Line label="Variável">{slot(n.slot)}</Line>}
                  {primary && n && !stale && (
                    <button className="sim-more" onClick={() => locate(n.id)}>
                      <LocateFixed size={15} />
                      Localizar bloco
                    </button>
                  )}
                </div>
              )}
            </li>
          );
        })}
      </ol>
    </>
  );
}
function Changes({ test }) {
  const [only, filter] = useState(true);
  const rows = Object.entries(fields).map(([k, label]) => {
    const before = test.sample[k],
      raw = test.form[k],
      after = test.resolved[k] ?? raw;
    const changed = before !== after || before !== raw;
    const removed = changed && !!before && !after && !raw;
    const Icon = fieldIcons[k];
    const title = (
      <>
        <Icon size={15} />
        <b>{label}</b>
        <span className="sim-pill">
          {removed ? 'Removido' : changed ? 'Alterado' : 'Preservado'}
        </span>
      </>
    );
    if (only && !changed) return null;
    const rich = ['tratativa', 'notes'].includes(k);
    return (
      <div
        className="sim-change"
        key={k}
        data-change={removed ? 'removed' : changed ? 'changed' : 'same'}
      >
        {rich ? (
          <Fold title={title} open={changed}>
            {changed && (
              <Line label="Antes">
                <Value value={before} format blank="Não preenchido" />
              </Line>
            )}
            {raw !== after ? (
              <Fold title="Depois (modelo vinculado)">
                <Line label="Modelo">
                  <Value value={raw} format />
                </Line>
              </Fold>
            ) : (
              <Line label={changed ? 'Depois' : 'Conteúdo'}>
                <Value value={raw} format blank="Não preenchido" />
              </Line>
            )}
            {raw !== after && (
              <Line label="Conteúdo resolvido">
                <Value value={after} format />
              </Line>
            )}
          </Fold>
        ) : (
          <>
            <div className="sim-row">{title}</div>
            <div className="sim-pair">
              {changed && (
                <>
                  <Value value={before} blank="Não preenchido" />
                  <ArrowRight size={14} />
                </>
              )}
              <Value value={after} blank="Não preenchido" />
            </div>
          </>
        )}
      </div>
    );
  });
  return (
    <>
      <h3>
        <GitCompareArrows size={17} />
        Alterações no atendimento
      </h3>
      <div className="sim-row">
        Mostrar somente alterações
        <Switch label="Mostrar somente alterações" value={only} on={filter} />
      </div>
      {rows.some(Boolean) ? rows : <small>Nenhum campo alterado.</small>}
    </>
  );
}
function Variables({ test, stale, waiting }) {
  const { flow, values, lib } = test;
  const traceFailed = (n) =>
    test.trace.some((t) => t.flowId === flow.id && t.node === n.id && t.state === 'error');
  const slots = (n) => [n.slot, ...(n.results || []).map((r) => r.slot)];
  return (
    <>
      <h3>
        <Braces size={17} />
        Variáveis
      </h3>
      {catalog(lib.vars).map((v) => {
        const value = values?.[v.id];
        const affected = flow.nodes.filter((n) => slots(n).includes(v.id));
        const failed = test.error && affected.some((n) => n.id === test.node || traceFailed(n));
        const pending =
          waiting &&
          affected.some((n) => !test.trace.some((t) => t.flowId === flow.id && t.node === n.id));
        const note = stale
          ? 'Desatualizada'
          : failed
            ? 'Falha'
            : pending
              ? 'Pendente'
              : !values
                ? 'Indisponível'
                : empty(value)
                  ? 'Sem valor'
                  : '';
        const Icon = failed ? TriangleAlert : note ? CircleMinus : CircleCheck;
        return (
          <div key={v.id} className="sim-var" data-state={failed ? 'error' : note ? 'empty' : 'ok'}>
            <Icon size={14} aria-label={note || 'Resolvida'} />
            <span className="dh-variable">{tokenFor(v)}</span>
            <div>
              {note && <small>{note}</small>}
              {!empty(value) && <Value value={value} />}
            </div>
          </div>
        );
      })}
    </>
  );
}
export default function SimulationResults({ test, locate, stale }) {
  const { flow, trace, usage, focus } = test;
  const [state, label] = status(test);
  const missed = flow.nodes.filter(
    (n) => !trace.some((t) => t.flowId === flow.id && t.node === n.id),
  );
  return (
    <div className="sim-report">
      {stale && (
        <div role="alert" className="sim-old">
          <TriangleAlert size={15} />
          Resultado desatualizado. Simule novamente.
        </div>
      )}
      <div role="status" className="dh-run-controls">
        <StatusBadge state={stale ? 'stale' : state}>
          {stale ? 'Execução anterior' : label}
        </StatusBadge>
      </div>
      {test.error && (
        <div className="sim-error">
          {test.error}
          {!stale && test.node && !trace.some((t) => t.node === test.node) && (
            <button onClick={() => locate(test.node)}>
              <LocateFixed size={15} />
              Localizar bloco
            </button>
          )}
        </div>
      )}
      <Metrics usage={usage} />
      <Timeline {...{ test, locate, stale }} />
      {test.form && <Changes test={test} />}
      <Variables test={test} stale={stale} waiting={state === 'confirm'} />
      <Fold
        title={
          <>
            <Info size={16} />
            Informações da execução
          </>
        }
      >
        {test.form && (
          <>
            <Line label="Confirmação">
              {test.overwrites.map((k) => fields[k]).join(', ') || 'Dispensada'}
            </Line>
            <Line label="Foco">
              {focus
                ? fields[focus.field] + ' [' + focus.from + ', ' + focus.to + ']'
                : 'Preservado'}
            </Line>
          </>
        )}
        {test.error && !trace.length ? (
          <Line label="Etapas">Histórico indisponível</Line>
        ) : (
          <Line label="Não percorridos">
            {missed
              .map((n) => [name(n), fields[n.field] || n.name].filter(Boolean).join(' - '))
              .join(', ') || 'Nenhum'}
          </Line>
        )}
        {usage && (
          <>
            <Line label="Passos">
              {usage.steps} de {limits.steps}
            </Line>
            <Line label="Volume lógico">
              {usage.bytes} bytes de {limits.bytes}
            </Line>
          </>
        )}
        {test.code && <Line label="Código">{test.code}</Line>}
      </Fold>
      {test.warnings?.map((w, i) => (
        <div className="sim-old" key={i}>
          {w.message}
          {w.node && !stale && (
            <button onClick={() => locate(w.node)}>
              <LocateFixed size={14} />
              Localizar bloco
            </button>
          )}
        </div>
      ))}
    </div>
  );
}
