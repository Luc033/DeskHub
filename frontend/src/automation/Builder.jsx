import { useRef, useState, useEffect } from 'react';
import {
  Plus,
  Timer,
  Play,
  Undo,
  Redo,
  Maximize,
  ShieldCheck,
  ChevronLeft,
  ChevronRight,
  Settings2,
} from 'lucide-react';
import { newDraftId as uid } from '../lib/attendanceDraftStorage';
import { fields, triggers, modes, operators, catalog, tokenFor, validate } from './engine';
import { limits, dataKinds } from './engine';
import { example } from './example';
import Canvas from './Canvas';
import Simulator from './Simulator';
import { Inspector, Switch, Choice } from './Controls';

import { moveLinear, without } from './graph';
function Collapse({ open, toggle, title, right = false }) {
  const Icon = open === right ? ChevronRight : ChevronLeft;
  return (
    <button
      className="dh-fold"
      title={title}
      aria-label={(open ? 'Recolher ' : 'Expandir ') + title}
      aria-expanded={open}
      onClick={() => toggle(!open)}
    >
      <Icon size={17} strokeWidth={2.6} />
    </button>
  );
}
function create(preset, example = false) {
  const id = uid();
  return {
    id: uid(),
    name: preset?.name || (example ? 'Preencher rejeição NF-e' : 'Nova automação'),
    description: '',
    type: preset?.type || 'both',
    trigger: preset || example ? 'shortcut' : 'manual',
    shortcut: preset?.id || null,
    order: 10,
    first: example ? id : 'end',
    nodes: example
      ? [
          {
            id,
            kind: 'action',
            field: 'descricao',
            mode: 'select',
            target: 'XXX',
            occurrence: 'first',
            parts: [],
            next: 'end',
          },
        ]
      : [],
  };
}
export default function Builder({ lib, preset, save, guard, busy }) {
  const initial = (preset ? lib.flows.find((x) => x.draft.shortcut === preset.id) : lib.flows[0])
    ?.draft;
  const [flow, put] = useState(() => initial || create(preset)),
    [selected, select] = useState('root');
  const [past, back] = useState([]),
    [future, forward] = useState([]);
  const [q, search] = useState(''),
    [zoom, scale] = useState(1),
    [test, simulate] = useState(false);
  const [list, show] = useState(true),
    [tools, palette] = useState(true),
    [config, inspect] = useState(true),
    [check, report] = useState(false);
  const simulation = useRef(null);
  const viewport = useRef(null),
    panel = useRef(null);
  const row = lib.flows.find((x) => x.draft.id === flow.id);
  const dirty = row
    ? JSON.stringify(row.draft) !== JSON.stringify(flow)
    : !!(preset || past.length || flow.nodes.length || flow.name !== 'Nova automação');
  const issues = validate(flow, lib);
  if (flow.trigger !== 'manual' && flow.trigger !== 'shortcut') {
    const conflict = lib.flows
      .map((x) => x.live)
      .find(
        (f) =>
          f &&
          f.id !== flow.id &&
          f.trigger === flow.trigger &&
          f.order === flow.order &&
          (f.type === flow.type || [flow.type, f.type].includes('both')) &&
          (flow.trigger !== 'confirm' || f.field === flow.field),
      );
    if (conflict)
      issues.push({
        node: 'root',
        field: 'order',
        message: 'Escolha uma ordem diferente da automação ' + conflict.name,
      });
  }
  const configErrors = issues.length;
  const writes = new Set();
  for (const n of flow.nodes)
    if (n.kind === 'action' && ['set', 'replace', 'model'].includes(n.mode)) {
      if (writes.has(n.field))
        issues.push({
          node: n.id,
          warning: true,
          message: 'Confira na simulação as escritas sucessivas em ' + fields[n.field],
        });
      writes.add(n.field);
    }
  const node = flow.nodes.find((x) => x.id === selected);
  const describe = (n) =>
    !n
      ? 'Início'
      : flow.nodes.indexOf(n) +
        1 +
        '. ' +
        (n.kind === 'delay'
          ? 'Aguardar ' + n.duration + ' ' + n.unit
          : dataKinds[n.kind]
            ? n.kind === 'lookup'
              ? 'Consultar Hub · ' +
                (n.results?.length ?? 1) +
                ' ' +
                ((n.results?.length ?? 1) === 1 ? 'resultado' : 'resultados')
              : dataKinds[n.kind] + (n.name ? ' · ' + n.name : '')
            : n.kind === 'if'
              ? n.rules
                  .map(
                    (r) =>
                      (fields[r.field] || 'Valor') + ' ' + operators[r.op] + ' ' + (r.value || ''),
                  )
                  .join(n.group === 'all' ? ' e ' : ' ou ')
              : modes[n.mode] + ' - ' + fields[n.field] + (n.target ? ' “' + n.target + '”' : ''));
  useEffect(() => {
    guard(busy ? 'saving' : dirty ? 'dirty' : '');
    const warn = (e) => {
      e.preventDefault();
      e.returnValue = true;
    };
    if (dirty) window.addEventListener('beforeunload', warn);
    return () => {
      guard('');
      window.removeEventListener('beforeunload', warn);
    };
  }, [guard, dirty, busy]);
  function change(changes) {
    back([...past.slice(-39), flow]);
    forward([]);
    const next = { ...flow, ...changes };
    // Restoring the default must not dirty a legacy flow or invalidate a pending confirmation.
    if (next.autoUpdateVariables === true && row?.draft.autoUpdateVariables === undefined)
      delete next.autoUpdateVariables;
    put(next);
  }
  function choose(f, force = false) {
    if (preset?.pending) return alert('Salve o atalho e a automação antes de trocar de fluxo.');
    if (!force && dirty && !confirm('Descartar alterações não salvas?')) return;
    simulation.current = null;
    put(f);
    back([]);
    forward([]);
    select('root');
    simulate(false);
    report(false);
  }
  function set(changes) {
    if (!node) return change(changes);
    change({ nodes: flow.nodes.map((x) => (x === node ? { ...x, ...changes } : x)) });
  }
  function locate(id) {
    select(id);
    requestAnimationFrame(() => {
      const map = viewport.current;
      const target = map?.querySelector('[aria-pressed=true]');
      if (!target) return;
      const box = target.getBoundingClientRect();
      const frame = map.getBoundingClientRect();
      map.scrollBy({
        left: box.left - frame.left + (box.width - frame.width) / 2,
        top: box.top - frame.top + (box.height - frame.height) / 2,
      });
    });
  }
  function go({ node: id, field }) {
    select(id);
    simulate(false);
    inspect(true);
    requestAnimationFrame(() => {
      viewport.current
        ?.querySelector('[data-node="' + id + '"]')
        ?.scrollIntoView({ block: 'center', inline: 'center' });
      const el = panel.current?.querySelector(
        field ? '[data-key="' + field + '"]' : 'input,select',
      );
      el?.focus({ preventScroll: true });
      if (el) el.scrollIntoView({ block: 'nearest' });
    });
  }
  function add(data, edge = 'next') {
    if (flow.nodes.length >= limits.nodes) {
      report(true);
      return;
    }
    const id = uid(),
      next = node ? node[edge] : flow.first;
    const nodes = flow.nodes.map((x) => (x === node ? { ...x, [edge]: id } : x));
    nodes.splice(node ? nodes.findIndex((x) => x.id === node.id) + 1 : 0, 0, { ...data, id, next });
    change({ nodes, first: node ? flow.first : id });
    go({ node: id });
  }
  function remove(target) {
    change(without(flow, node.id, target));
    select('root');
  }
  function move(delta) {
    const next = moveLinear(flow, selected, delta);
    if (next) change(next);
  }
  async function persist(id, toggle) {
    const flows = row
      ? lib.flows.map((x) => (x === row ? { draft: flow } : x))
      : [...lib.flows, { draft: flow }];
    const saved = await save({ flows, ...(id ? { [toggle ? 'activate' : 'disable']: id } : {}) });
    const updated = saved?.flows.find((x) => x.draft.id === flow.id);
    if (updated) put(updated.draft);
  }
  const action = {
    kind: 'action',
    field: 'descricao',
    mode: 'fill',
    parts: [],
    occurrence: 'first',
  };
  const condition = {
    kind: 'if',
    rules: [{ field: 'descricao', op: 'contains', value: 'XXX' }],
    group: 'all',
    no: 'end',
  };
  return (
    <div className="dh-builder" inert={busy}>
      {list ? (
        <section className="dh-box dh-list">
          <div className="flex gap-2">
            <input
              type="search"
              placeholder="Buscar automação..."
              aria-label="Buscar automação"
              value={q}
              onChange={(e) => search(e.target.value)}
            />
            <Collapse title="Lista" open={list} toggle={show} />
            <button className="primary" title="Criar automação" onClick={() => choose(create())}>
              <Plus size={17} />
            </button>
          </div>
          {lib.flows
            .filter((x) => x.draft.name.toLowerCase().includes(q.toLowerCase()))
            .map((x) => (
              <div className="dh-entry" key={x.draft.id} data-current={row === x}>
                <button onClick={() => choose(x.draft)}>
                  <b>{x.draft.name || 'Sem nome'}</b>
                  <small>
                    {x.draft.description || triggers[x.draft.trigger]} - Ordem {x.draft.order}
                  </small>
                  {x.live && JSON.stringify(x.live) !== JSON.stringify(x.draft) && (
                    <small>Rascunho pendente</small>
                  )}
                </button>
                <Switch
                  label={'Executar ' + x.draft.name}
                  value={x.live}
                  on={(v) =>
                    row === x
                      ? persist(x.draft.id, v)
                      : save({ [v ? 'activate' : 'disable']: x.draft.id })
                  }
                />
              </div>
            ))}
          <h3>Modelo opcional</h3>
          <button
            onClick={() =>
              choose(
                create(
                  lib.presets.find((p) => p.description.includes('XXX')),
                  true,
                ),
              )
            }
          >
            Rejeição XXX em NF-e
          </button>
          <button
            title="Cadastre codigo_rejeicao e resolucao_rejeicao como resultados vinculados. Selecione o atalho e a mensagem base."
            onClick={() => {
              const p = lib.presets.find((x) => x.description.includes('XXX'));
              const nodes = example(p, undefined, lib.vars);
              choose({
                ...create(p, true),
                first: nodes[0].id,
                nodes,
                name: 'Orientação dinâmica',
              });
            }}
          >
            Orientação dinâmica
          </button>

          <p>
            {lib.flows.filter((x) => x.live).length} de {lib.flows.length} ativas
          </p>
        </section>
      ) : (
        <aside className="dh-list dh-strip">
          <Collapse title="Lista" open={list} toggle={show} />
        </aside>
      )}
      {tools ? (
        <section className="dh-box dh-palette">
          <h3>
            <Collapse title="Catálogo" open={tools} toggle={palette} />
            Gatilhos
          </h3>
          {Object.entries(triggers).map(([key, label]) => (
            <button
              key={key}
              onClick={() => {
                go({ node: 'root' });
                change({ trigger: key });
              }}
            >
              <Play size={12} />
              {label}
            </button>
          ))}
          <h3>Condições</h3>
          <button onClick={() => add(condition)}>+ Todas ou qualquer</button>
          <h3>Dados e controle</h3>
          {Object.entries(dataKinds).map(([kind, label]) => (
            <button
              key={kind}
              onClick={() =>
                add({
                  kind,
                  parts: ['stop', 'await', 'delay'].includes(kind)
                    ? []
                    : [{ kind: 'field', ref: 'descricao' }],
                  ...(kind === 'delay' ? { duration: 2, unit: 's' } : {}),
                  ...(kind === 'await' ? { field: 'descricao' } : {}),
                  ...(kind === 'switch' ? { cases: [{ value: '', to: 'end' }] } : {}),
                  ...(kind === 'lookup' ? { entity: 'Mensagem' } : {}),
                  ...(kind === 'extract' ? { method: 'digits', index: 1, count: 1 } : {}),
                  ...(kind === 'transform' ? { method: 'join' } : {}),
                  name: 'saida_' + (flow.nodes.length + 1),
                })
              }
            >
              {kind === 'delay' ? <Timer size={16} /> : '+'} {label}
            </button>
          ))}
          <h3>Ações</h3>
          {Object.entries(modes).map(([mode, label]) => (
            <button
              key={mode}
              onClick={() =>
                add({ ...action, mode, field: mode === 'model' ? 'tratativa' : 'descricao' })
              }
            >
              + {label}
            </button>
          ))}
          {node?.kind === 'if' && (
            <button onClick={() => add(action, 'no')}>+ Ação no ramo SENÃO</button>
          )}
          <h3>Campos suportados</h3>
          {Object.values(fields).map((v) => (
            <small key={v}>{v}</small>
          ))}
          <h3>Variáveis</h3>
          {catalog(lib.vars).map((v) => (
            <small key={v.id}>{tokenFor(v)}</small>
          ))}
        </section>
      ) : (
        <aside className="dh-palette dh-strip">
          <Collapse title="Catálogo" open={tools} toggle={palette} />
        </aside>
      )}
      <section className="dh-box dh-board">
        <header>
          <b>
            {flow.name} {dirty ? '- Não salvo' : ''}
          </b>
          <button onClick={() => report(!check)}>
            <ShieldCheck size={14} /> Validar fluxo ({configErrors} erros -{' '}
            {issues.length - configErrors} avisos)
          </button>
          <button
            onClick={() => {
              inspect(true);
              simulate(!test);
            }}
          >
            <Play size={13} /> Testar
          </button>
          <button
            title="Desfazer"
            disabled={!past.length}
            onClick={() => {
              if (!past.at(-1).nodes.some((n) => n.id === selected)) select('root');
              put(past.at(-1));
              back(past.slice(0, -1));
              forward([flow, ...future]);
            }}
          >
            <Undo size={14} />
          </button>
          <button
            title="Refazer"
            disabled={!future.length}
            onClick={() => {
              if (!future[0].nodes.some((n) => n.id === selected)) select('root');
              put(future[0]);
              back([...past, flow]);
              forward(future.slice(1));
            }}
          >
            <Redo size={14} />
          </button>
          <button
            title="Ajustar à tela"
            onClick={() => {
              const v = viewport.current;
              const el = v.firstElementChild;
              scale(
                Math.min(
                  1,
                  (v.clientWidth / el.offsetWidth) * zoom,
                  (v.clientHeight / el.offsetHeight) * zoom,
                ),
              );
              v.scrollTo(0, 0);
            }}
          >
            <Maximize size={14} />
          </button>
          <Choice
            label="Zoom"
            options={Object.fromEntries(
              [0.5, 0.75, 1, 1.25, 1.5, zoom].map((z) => [String(z), Math.round(z * 100) + '%']),
            )}
            value={String(zoom)}
            on={(v) => scale(Number(v))}
          />
        </header>
        {check && (
          <div className="dh-problems">
            {issues.length
              ? issues.map((i, k) => (
                  <button key={k} className={i.warning ? 'warning' : ''} onClick={() => go(i)}>
                    {i.message}
                  </button>
                ))
              : 'Estrutura válida. Teste o cenário antes de ativar.'}
          </div>
        )}
        <Canvas
          key={flow.id}
          {...{ flow, selected, describe, issues, zoom, viewport, remove, move }}
          duplicate={() =>
            add(
              node.kind === 'action' || node.kind === 'if'
                ? node
                : {
                    ...node,
                    slot: '',
                    name: 'saida_' + (flow.nodes.length + 1),
                    ...(node.results
                      ? {
                          results: node.results.map((r, i) => ({
                            ...r,
                            id: uid(),
                            slot: '',
                            name: 'saida_' + (flow.nodes.length + 1) + '_' + (i + 1),
                          })),
                        }
                      : {}),
                  },
            )
          }
          connect={(edge, id) =>
            typeof edge === 'number'
              ? set({ cases: node.cases.map((c, i) => (i === edge ? { ...c, to: id } : c)) })
              : set({ [edge]: id })
          }
          select={(id) => {
            select(id);
            inspect(true);
            simulate(false);
          }}
        />
      </section>
      <section
        className="dh-box dh-config"
        ref={panel}
        style={config ? undefined : { display: 'none' }}
      >
        <header className="flex gap-1 items-center">
          <Collapse title="Inspetor" open={config} toggle={inspect} right />
          <Settings2 size={16} />
          <h3>
            {test
              ? 'Simulação'
              : !node
                ? 'Configuração do fluxo'
                : node.kind === 'if'
                  ? 'Configuração da condição'
                  : dataKinds[node.kind] || 'Configuração da ação'}
          </h3>
        </header>
        <div className={test ? "sim-host" : "dh-scroll"}>
          {test ? (
            <Simulator
              library={lib}
              pending={preset?.pending ? preset : null}
              {...{ flow, locate, simulation }}
              close={() => simulate(false)}
            />
          ) : (
            <Inspector {...{ flow, set, selected, lib, describe }} />
          )}
          {!node && !test && row && (
            <button
              onClick={async () => {
                if (confirm('Excluir fluxo e preservar o atalho?')) {
                  const flows = lib.flows.filter((x) => x !== row);
                  if (await save({ flows })) choose(flows[0]?.draft || create(), true);
                }
              }}
            >
              Excluir automação
            </button>
          )}
        </div>
        <button className="primary" onClick={() => persist()}>
          {preset?.pending ? 'Salvar atalho e automação' : 'Salvar automação'}
        </button>
      </section>
      {!config && (
        <aside className="dh-config dh-strip">
          <Collapse title="Inspetor" open={config} toggle={inspect} right />
        </aside>
      )}
    </div>
  );
}
