import { moveLinear, safeTarget } from './graph';
import { ArrowUp, ArrowDown, Copy, Trash2, Unplug } from 'lucide-react';
import { useRef, useState, useLayoutEffect } from 'react';
import { CheckCircle, Play, TriangleAlert, Filter, Pencil } from 'lucide-react';
import {
  Scissors,
  Braces,
  Search,
  GitBranch,
  WandSparkles,
  Timer,
  Pause,
  Octagon,
} from 'lucide-react';
import { triggers } from './engine';
export default function Canvas({
  flow,
  select,
  selected,
  describe,
  issues,
  zoom,
  viewport,
  remove,
  move,
  duplicate,
  connect,
}) {
  const [pending, setPending] = useState(null);
  const mode = pending?.flow === flow && pending.id === selected ? pending.mode : null;
  const source = flow.nodes.find((n) => n.id === selected);
  useLayoutEffect(() => {
    if (mode) viewport.current?.querySelector('[data-target=true]')?.focus();
  }, [mode, viewport]);
  function cancel() {
    setPending(null);
    requestAnimationFrame(() => viewport.current?.querySelector('[aria-pressed=true]')?.focus());
  }
  function begin(mode) {
    setPending({ flow, id: selected, mode });
  }
  function choose(id) {
    if (!mode) return select(id === 'end' ? 'root' : id);
    setPending(null);
    if (mode === 'delete') remove(id);
    else connect(mode, id);
  }
  const grab = useRef(null);
  const points = new Map(),
    nodes = [{ id: 'root', next: flow.first }, ...flow.nodes, { id: 'end' }];
  const levels = new Map([['root', 0]]);
  for (let i = 0; i < nodes.length; i++)
    for (const n of nodes) {
      for (const dest of [n.next, n.no, ...(n.cases || []).map((c) => c.to)])
        if (dest && levels.has(n.id) && levels.get(n.id) < nodes.length)
          levels.set(dest, Math.max(levels.get(dest) || 0, levels.get(n.id) + 1));
    }
  const lines = new Map();
  for (const n of nodes) {
    const level = levels.get(n.id) ?? lines.size;
    if (!lines.has(level)) lines.set(level, []);
    lines.get(level).push(n);
  }
  const width = Math.max(385, ...Array.from(lines.values(), (v) => v.length * 208)),
    height = (Math.max(...lines.keys()) + 1) * 132 + 24;
  for (const [row, list] of lines)
    list.forEach((n, i) =>
      points.set(n.id, { x: width / 2 + (i - (list.length - 1) / 2) * 208, y: 24 + row * 132 }),
    );
  return (
    <>
      {mode && (
        <div
          className="dh-rewire"
          role="status"
          onKeyDown={(e) => {
            if (e.key === 'Escape') cancel();
          }}
        >
          {mode === 'delete'
            ? 'Escolha o caminho que continuará após excluir a condição.'
            : 'Selecione o destino da conexão.'}
          <button onClick={cancel}>Cancelar</button>
        </div>
      )}
      <div
        onKeyDown={(e) => {
          if (e.key === 'Escape' && mode) {
            e.stopPropagation();
            cancel();
          }
        }}
        className="dh-map"
        ref={viewport}
        style={{ backgroundSize: 16 * zoom + 'px ' + 16 * zoom + 'px' }}
        onPointerDown={(e) => {
          if (e.target.closest('button') || e.pointerType === 'touch') return;
          const v = e.currentTarget;
          grab.current = [e.clientX + v.scrollLeft, e.clientY + v.scrollTop];
          v.setPointerCapture(e.pointerId);
        }}
        onPointerMove={(e) => {
          if (grab.current && e.buttons)
            e.currentTarget.scrollTo(grab.current[0] - e.clientX, grab.current[1] - e.clientY);
        }}
        onPointerUp={() => (grab.current = null)}
      >
        <div
          style={{ width: width * zoom, height: height * zoom, margin: 'auto', overflow: 'hidden' }}
        >
          <div
            style={{
              position: 'relative',
              width,
              height,
              transformOrigin: 'top left',
              transform: 'scale(' + zoom + ')',
            }}
          >
            <svg width={width} height={height} aria-hidden="true">
              <defs>
                <marker
                  id="dh-tip"
                  markerWidth="6"
                  markerHeight="6"
                  refX="5"
                  refY="3"
                  orient="auto"
                >
                  <path d="M0 0L6 3L0 6Z" fill="#0a987b" />
                </marker>
              </defs>
              {nodes.flatMap((n) =>
                ['next', 'no', ...(n.cases || []).map((_, i) => i)].map((edge) => {
                  const a = points.get(n.id),
                    b = points.get(typeof edge === 'number' ? n.cases[edge].to : n[edge]);
                  if (!b) return null;
                  const y = a.y + 54,
                    mid = y + 20,
                    x =
                      n.kind === 'if'
                        ? a.x + (edge === 'next' ? -48 : 48)
                        : n.kind === 'switch'
                          ? a.x -
                            75 +
                            (150 * (edge === 'next' ? 0 : edge + 1)) / Math.max(1, n.cases.length)
                          : a.x;
                  const bypass = b.y - a.y > 140;
                  const lane = edge === 'no' ? width - 9 : 9;
                  const path = bypass
                    ? ['M', x, y, 'V', mid, 'H', lane, 'V', b.y - 14, 'H', b.x, 'V', b.y - 1]
                    : ['M', x, y, 'V', mid, 'H', b.x, 'V', b.y - 1];
                  const error = issues.some((p) => p.node === n.id && p.field === edge);
                  return (
                    <g key={n.id + edge}>
                      <path
                        stroke={error ? '#e34141' : edge === 'no' ? '#7388a5' : '#078974'}
                        strokeWidth="1.5"
                        fill="none"
                        markerEnd="url(#dh-tip)"
                        d={path.join(' ')}
                      />
                      {(n.kind === 'if' || n.kind === 'switch') && (
                        <text
                          x={x + 5}
                          y={y + 14}
                          fontSize="12"
                          fill={edge === 'next' ? '#059669' : '#7388a5'}
                        >
                          {n.kind === 'switch'
                            ? edge === 'next'
                              ? 'Padrão'
                              : String(edge + 1)
                            : edge === 'next'
                              ? 'Então'
                              : 'Senão'}
                        </text>
                      )}
                    </g>
                  );
                }),
              )}
            </svg>
            {nodes.map((n) => {
              const { x, y } = points.get(n.id),
                start = n.id === 'root',
                end = n.id === 'end';
              const Icon = start
                ? Play
                : end
                  ? CheckCircle
                  : n.kind === 'if'
                    ? Filter
                    : {
                        extract: Scissors,
                        assign: Braces,
                        lookup: Search,
                        switch: GitBranch,
                        transform: WandSparkles,
                        delay: Timer,
                        await: Pause,
                        stop: Octagon,
                      }[n.kind] || Pencil;
              const problem = issues.find((p) => p.node === n.id);
              const label = start
                ? 'Início - ' + triggers[flow.trigger]
                : end
                  ? 'Concluir fluxo'
                  : describe(n);
              const target =
                mode &&
                safeTarget(flow, selected, n.id) &&
                (mode !== 'delete' ||
                  [source.next, source.no, ...(source.cases || []).map((c) => c.to)].includes(
                    n.id,
                  ));
              return (
                <div key={n.id}>
                  <button
                    disabled={!!mode && !target}
                    data-target={!!target}
                    data-node={n.id}
                    key={n.id}
                    style={{ left: x - 94, top: y }}
                    className={
                      'dh-node ' +
                      (start || end || n.kind === 'if' ? 'tint ' : '') +
                      (problem ? (problem.warning ? 'warning' : 'fault') : '')
                    }
                    aria-pressed={selected === n.id}
                    title={problem?.message || label}
                    onClick={() => choose(n.id)}
                  >
                    <Icon size={16} />
                    <span>{label}</span>
                    {problem && (
                      <TriangleAlert
                        aria-label={problem.warning ? 'Atenção' : 'Corrigir'}
                        size={16}
                      />
                    )}
                  </button>
                  {n.id === selected && !end && !mode && (
                    <div className="dh-node-actions" style={{ left: x + 94, top: y - 24 }}>
                      {!start && (
                        <>
                          <button
                            aria-label="Subir"
                            title="Subir"
                            disabled={!moveLinear(flow, n.id, -1)}
                            onClick={() => move(-1)}
                          >
                            <ArrowUp />
                          </button>
                          <button
                            aria-label="Descer"
                            title="Descer"
                            disabled={!moveLinear(flow, n.id, 1)}
                            onClick={() => move(1)}
                          >
                            <ArrowDown />
                          </button>
                          <button aria-label="Duplicar" title="Duplicar" onClick={duplicate}>
                            <Copy className="text-teal-600" />
                          </button>
                          <button
                            aria-label="Excluir"
                            title="Excluir"
                            onClick={() =>
                              (n.kind === 'if' && n.no !== n.next) || n.kind === 'switch'
                                ? begin('delete')
                                : remove(n.next)
                            }
                          >
                            <Trash2 className="text-red-500" />
                          </button>
                        </>
                      )}
                    </div>
                  )}
                  {n.id === selected && !end && !mode && (
                    <div className="dh-connect" style={{ left: x - 94, top: y + 56 }}>
                      {n.kind === 'switch' ? (
                        <button title="Reconectar caminho padrão" onClick={() => begin('next')}>
                          <GitBranch />
                        </button>
                      ) : n.kind === 'if' ? (
                        ['next', 'no'].map((edge) => (
                          <button
                            key={edge}
                            title={edge === 'next' ? 'Reconectar Então' : 'Reconectar Senão'}
                            onClick={() => begin(edge)}
                          >
                            <Unplug />
                          </button>
                        ))
                      ) : (
                        <button
                          title="Reconectar saída"
                          onClick={() => begin(start ? 'first' : 'next')}
                        >
                          <Unplug />
                        </button>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </>
  );
}
