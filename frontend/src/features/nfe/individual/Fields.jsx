import { sessionIndex } from './search.js';
import { terms, searchRow } from './terms.js';
import { useEffect, useState, useMemo, useLayoutEffect, useRef } from 'react';
import { ChevronRight, ChevronDown, CodeXml, Search } from 'lucide-react';
import { CopyValue } from '../components/Fiscal';
import { amount, fragment, norm, checkTag, severity } from './model';

import { reveal } from './scroll';
export function Fields({ fields, ctx, all = false }) {
  const { level, target, xml, data } = ctx;
  const groups = new Map();
  const root = useRef(null);
  useLayoutEffect(() => {
    if (target) reveal(root.current?.querySelector('.fx-hit'));
  }, [target, level]);
  for (const f of fields) {
    const path = f.node.parent.location
      .split('/')
      .slice(1)
      .filter((k) => !/^(\w+:)?(nfeProc|NFe|infNFe|det)\[/.test(k))
      .join(' / ')
      .replaceAll('[1]', '');
    if (!groups.has(path)) groups.set(path, []);
    groups.get(path).push(f);
  }
  if (!fields.length)
    return <p className="fx-empty">Grupo ausente neste XML. A ausência não representa valor zero.</p>;
  return (
    <div ref={root}>
      {[...groups].map(([path, rows]) => (
        <section key={path} className="fx-fields">
          <h4>{path || 'Identificação'}</h4>
          {rows.map((f, i) => {
            const hit = f.node === target;
            const formatted = amount(f.tag, f.value);
            const invalid = formatted === 'Valor inválido';
            if (
              !all &&
              !level &&
              !hit &&
              !invalid &&
              i >= 6 &&
              !/^(v|p|q|CST|CSOSN|cClassTrib|orig|modBC)/.test(f.tag)
            )
              return null;
            return (
              <div key={f.node.number} className={hit ? 'fx-hit' : ''}>
                <button title={f.node.location} onClick={() => xml(f.node)}>
                  {f.title}
                  {level === 2 && <code>{f.tag}</code>}
                </button>
                <b className={invalid ? 'fx-error' : ''}>{formatted}</b>
                {level === 2 && (
                  <div className="fx-tech">
                    <code>{f.node.location}</code>
                    <small>
                      Original do XML · {f.value || 'Campo vazio'} · {f.meta?.type || 'Sem classificação'}
                    </small>
                    <CopyValue text={f.value} title={'Copiar ' + f.tag} />
                    <CopyValue text={fragment(data.source, f.node)} title="Copiar fragmento" />
                    <pre>{fragment(data.source, f.node)}</pre>
                  </div>
                )}
              </div>
            );
          })}
        </section>
      ))}
    </div>
  );
}

export function SearchBox({ data, go }) {
  const [text, set] = useState('');
  const query = norm(text.trim());
  const ref = useRef(null);
  const [response, receive] = useState({ ready: false, query: '', hits: [] });
  const [limit, more] = useState(60);
  useEffect(() => {
    const index = sessionIndex(data, receive);
    ref.current = index;
    return () => index.close();
  }, [data]);
  useEffect(() => {
    ref.current.search(query);
  }, [query]);
  const hits = response.query === query ? response.hits : [];
  return (
    <div
      className="fx-search"
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget)) set('');
      }}
      onKeyDown={(e) => {
        if (e.key === 'Escape') set('');
        if (e.key === 'Enter' && e.target.tagName === 'INPUT' && hits.length) {
          go(hits[0]);
          set('');
        }
      }}
    >
      <Search />
      <input
        type="search"
        aria-label="Pesquisar na nota"
        disabled={!response.ready}
        aria-busy={!response.ready}
        placeholder={response.ready ? 'Pesquisar na nota…' : 'Indexando pesquisa…'}
        value={text}
        onChange={(e) => {
          more(60);
          set(e.target.value);
        }}
      />
      {query && (
        <div className="fx-results" data-scroll="">
          <small role="status">
            {response.query !== query ? 'Pesquisando…' : hits.length + ' resultados'}
          </small>
          {hits.slice(0, limit).map((f) => (
            <button
              key={f.node.number}
              onClick={() => {
                go(f);
                set('');
              }}
            >
              <b>
                {f.title} · {f.tag} · {f.value.slice(0, 90)}
              </b>
              <small>
                {f.node.index != null ? 'Item ' + data.items[f.node.index]?.n + ' · ' : ''}
                {f.node.location}
              </small>
            </button>
          ))}
          {limit < hits.length && <button onClick={() => more(limit + 60)}>Mostrar mais resultados</button>}
        </div>
      )}
    </div>
  );
}

export function Explorer({ ctx }) {
  const { data, selected, selectNode } = ctx;
  const [q, search] = useState(''),
    [closed, toggle] = useState(new Set());
  const [start, scroll] = useState(0);
  const box = useRef(null);
  const term = norm(q.trim());
  const visible = useMemo(() => {
    const visible = [];
    let skip;
    for (const n of data.nodes) {
      if (term) {
        if ((n.field ? terms(searchRow(n.field, data.items)) : norm(n.location)).includes(term))
          visible.push(n);
        continue;
      }
      if (skip && n.start < skip.end) continue;
      visible.push(n);
      if (closed.has(n)) skip = n;
    }
    return visible;
  }, [closed, data, term]);
  const first = Math.max(0, Math.min(visible.length - 40, start - 8));
  const current = selected || data.nodes[0];
  useLayoutEffect(() => {
    if (!box.current) return;
    const i = visible.indexOf(current);
    if (
      i >= 0 &&
      (i * 36 < box.current.scrollTop || i * 36 + 36 > box.current.scrollTop + box.current.clientHeight)
    ) {
      box.current.scrollTop = i * 36;
    }
  }, [current, visible]);
  const raw = fragment(data.source, current);
  return (
    <div className="fx-tree">
      <section className="fx-panel">
        <input
          aria-label="Pesquisar tags ou valores"
          placeholder="Pesquisar tags ou valores"
          value={q}
          onChange={(e) => {
            search(e.target.value);
            scroll(0);
            box.current.scrollTop = 0;
          }}
        />
        <div
          ref={box}
          className="fx-scroll"
          onScroll={(e) => scroll(Math.floor(e.currentTarget.scrollTop / 36))}
          onKeyDown={(e) => {
            if (!['ArrowUp', 'ArrowDown', 'Home', 'End'].includes(e.key)) return;
            e.preventDefault();
            const next =
              e.key === 'Home'
                ? 0
                : e.key === 'End'
                  ? visible.length - 1
                  : visible.indexOf(current) + (e.key === 'ArrowDown' ? 1 : -1);
            if (visible[next]) selectNode(visible[next]);
          }}
          tabIndex={0}
          role="region"
          aria-label="Estrutura do XML"
        >
          <div style={{ height: visible.length * 36, paddingTop: first * 36 }}>
            {visible.slice(first, first + 80).map((n) => (
              <div
                className="fx-node"
                key={n.number}
                style={{ paddingInlineStart: term ? 0 : Math.min(7, n.path.split('/').length - 1) * 12 }}
              >
                {!!n.children.length && !term && (
                  <button
                    aria-label={'Alternar ' + n.tag}
                    aria-expanded={!closed.has(n)}
                    onClick={() => {
                      const c = new Set(closed);
                      if (c.has(n)) c.delete(n);
                      else c.add(n);
                      toggle(c);
                    }}
                  >
                    {closed.has(n) ? <ChevronRight /> : <ChevronDown />}
                  </button>
                )}
                <button aria-pressed={n === current} title={n.location} onClick={() => selectNode(n)}>
                  {n.tag} {n.field?.value.slice(0, 45)}
                </button>
              </div>
            ))}
          </div>
        </div>
      </section>
      <section className="fx-panel">
        <div className="fx-row">
          <CodeXml />
          <strong>{current.tag}</strong>
          <CopyValue title="Copiar caminho" text={current.location} caption="Caminho" />
          <CopyValue title="Copiar valor" text={current.field?.value} caption="Valor" />
          <CopyValue title="Copiar fragmento" text={raw} caption="Fragmento" />
        </div>
        <code>{current.location}</code>
        <pre key={current.number} className="fx-scroll" tabIndex={0}>
          {raw}
        </pre>
      </section>
    </div>
  );
}

export function Reviews({ ctx, checks }) {
  const [state, set] = useState('');
  const { data, go, openItem, show } = ctx;
  const filtered = checks.filter((c) => !state || c.state === state);
  const [limit, more] = useState(80);
  return (
    <div>
      <div className="fx-row">
        <button aria-pressed={!state} onClick={() => set('')}>
          Todas · {checks.length}
        </button>
        {Object.entries(severity).map(([id, title]) => (
          <button key={id} aria-pressed={state === id} onClick={() => set(id)}>
            {title} · {checks.filter((c) => c.state === id).length}
          </button>
        ))}
      </div>
      {!filtered.length && <p className="fx-empty">Nenhuma verificação neste recorte.</p>}
      {filtered.slice(0, limit).map((r, i) => {
        const tag = checkTag(r);
        const f = (r.item?.fields || data.main).find(
          (f) =>
            f.tag === tag &&
            (r.item || f.node.path.includes('/ICMSTot/')) &&
            (tag !== 'vDif' || r.label.includes(f.id.split('/').at(-3)?.slice(1))),
        );
        return (
          <section key={i} className="fx-review">
            <b className={r.state === 'difference' ? 'fx-error' : ''}>
              {severity[r.state] || 'Não avaliada'} · {r.item ? 'Item ' + r.item.n : 'Documento'} · {r.label}
            </b>
            <p>
              Informado {r.actual ?? '—'} · Calculado {r.calculated ?? '—'} · Diferença {r.difference ?? '—'}
            </p>
            <small>
              {r.reason} {r.reference} {r.tolerance && ' · Tolerância ±' + r.tolerance}
            </small>
            <button onClick={() => (f ? go(f) : r.item ? openItem(r.item, 'Resumo') : show(2))}>
              Investigar {f?.tag}
              <ChevronRight />
            </button>
          </section>
        );
      })}
      {limit < filtered.length && <button onClick={() => more(limit + 80)}>Mais verificações</button>}
    </div>
  );
}
