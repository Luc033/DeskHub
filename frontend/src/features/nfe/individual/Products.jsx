import { useState, useMemo, useRef, useLayoutEffect, useCallback, memo } from 'react';
import {
  PanelLeft,
  Table2,
  ChartBar,
  ChevronLeft,
  ChevronRight,
  Maximize2,
  Minimize2,
  SlidersHorizontal,
  Columns3,
  Download,
  ArrowUp,
  ArrowDown,
  ArrowUpDown,
  X,
  RotateCcw,
} from 'lucide-react';
import { CopyValue } from '../components/Fiscal';
import {
  profiles,
  menu,
  modes,
  belongs,
  compare,
  sum,
  aggregable,
  money,
  amount,
  norm,
  fragment,
} from './model';
import { Fields, Reviews } from './Fields';
import { reveal } from './scroll';
import { download } from '../batch/config';

const empty = [],
  initialSort = ['order', 1];
const defaults =
  'cProd NCM CFOP CEST uCom qCom vUnCom vDesc vProd orig CST CSOSN cClassTrib modBC vBC pRedBC pICMS vICMS pMVAST pRedBCST vBCST pICMSST vICMSST pIBSUF vIBSUF pIBSMun vIBSMun pCBS vCBS vIBS pRedAliq pAliqEfet'.split(
    ' ',
  );
function title(f) {
  const scope = f.id.split('/').slice(2, -1);
  const component = scope.find((s) => ['gIBSUF', 'gIBSMun', 'gCBS'].includes(s));
  return (component ? component.slice(1) + ' · ' : '') + (f.title.length <= 22 ? f.title : f.tag);
}
function exportView(headers, rows, name) {
  const cell = (value) => {
    const s = String(value ?? '');
    return '"' + (/^[\s=+@-]/.test(s) ? "'" : '') + s.replaceAll('"', '""') + '"';
  };
  download(
    name + '.csv',
    new Blob(['\ufeff', [headers, ...rows].map((row) => row.map(cell).join(';')).join('\r\n')], {
      type: 'text/csv;charset=utf-8',
    }),
  );
}
const value = (item, key, p) =>
  key === 'order'
    ? String(item.i)
    : key === 'issue'
      ? item.checks.some((r) => ['difference', 'invalid'].includes(r.state))
        ? 'Sim'
        : 'Não'
      : key === 'present'
        ? item.fields.some((f) => belongs(f, p))
          ? 'Sim'
          : 'Não'
        : key === 'product'
          ? item.prod.xProd
          : item.values.get(key)?.value;
function rtc(raw) {
  const g = raw.imposto?.IBSCBS?.gIBSCBS;
  if (!g) return null;
  return (
    <div className="fx-table">
      <table>
        <caption>Tributação regular · XML</caption>
        <thead>
          <tr>
            {['Tributo', 'Alíquota', 'Redução', 'Efetiva', 'Valor'].map((k) => (
              <th key={k} scope="col">
                {k}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {['IBSUF', 'IBSMun', 'CBS'].map((k, i) => {
            const part = g['g' + k];
            return (
              part && (
                <tr key={k}>
                  <th scope="row">{['IBS estadual', 'IBS municipal', 'CBS'][i]}</th>
                  <td>{amount('p' + k, part['p' + k])}</td>
                  <td>{amount('pRedAliq', part.gRed?.pRedAliq)}</td>
                  <td>{amount('pAliqEfet', part.gRed?.pAliqEfet)}</td>
                  <td>{money(part['v' + k])}</td>
                </tr>
              )
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
const ProductList = memo(function ProductList({ items, active, pick }) {
  const box = useRef(null);
  const [first, scroll] = useState(0);
  const virtual = items.length > 200;
  const offset = virtual ? Math.min(first, items.length - 60) : 0;
  useLayoutEffect(() => {
    const el = box.current;
    if (!el?.clientHeight) return;
    const i = items.indexOf(active);
    if (virtual && i >= 0) {
      if (i * 56 < el.scrollTop || (i + 1) * 56 > el.scrollTop + el.clientHeight)
        el.scrollTop = Math.max(0, i * 56 - 56);
    } else reveal(el.querySelector('[aria-pressed=true]'));
  }, [active, items, virtual]);
  return (
    <div
      ref={box}
      data-scroll=""
      className="fx-scroll fx-products"
      role="region"
      aria-label="Lista de produtos"
      tabIndex={0}
      onScroll={(e) => {
        if (virtual) scroll(Math.max(0, Math.floor(e.currentTarget.scrollTop / 56) - 10));
      }}
      onKeyDown={(e) => {
        if (!['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(e.key) || !items.length) return;
        e.preventDefault();
        const i = items.indexOf(active);
        const next =
          e.key === 'Home' ? 0 : e.key === 'End' ? items.length - 1 : i + (e.key === 'ArrowDown' ? 1 : -1);
        if (items[next]) {
          box.current.focus();
          pick(items[next]);
        }
      }}
    >
      <div style={virtual ? { height: items.length * 56, paddingTop: offset * 56 } : undefined}>
        {items.slice(offset, virtual ? offset + 60 : undefined).map((it) => (
          <button
            key={it.i}
            style={virtual ? { height: 56 } : undefined}
            aria-pressed={it === active}
            onClick={() => pick(it)}
            title={it.prod.xProd}
          >
            <span>{it.n}</span>
            <span>
              {it.prod.xProd || 'Sem descrição'}
              <small>
                {it.prod.cProd} {it.prod.CFOP && ' · CFOP ' + it.prod.CFOP}
              </small>
            </span>
            <b>{money(it.prod.vProd)}</b>
          </button>
        ))}
        {!items.length && <p className="fx-empty">Nenhum produto encontrado.</p>}
      </div>
    </div>
  );
});
function Inspector({ ctx, rows, tools }) {
  const { data, item, group, openItem, prefs, save, xml, detail, setDetail, tab, mode } = ctx;
  const [wide, expand] = useState(false);
  const panel = useRef(null),
    nav = useRef(null),
    content = useRef(null);
  const index = rows.indexOf(item);
  const width = prefs.width || 35;
  const resize = (n) => save({ width: Math.min(48, Math.max(27, Math.round(n))) });
  useLayoutEffect(() => {
    reveal(nav.current?.querySelector('[aria-pressed=true]'));
  }, [group, detail, tab, mode]);
  // Keep the list independent from detail-only changes (mode, group, panel width).
  const action = useRef(null);
  useLayoutEffect(() => {
    action.current = (it) => openItem(it, group);
  }, [openItem, group]);
  const pick = useCallback((it) => action.current(it), []);
  const info = item.prod;
  const summary = item.fields.filter(
    (f) =>
      f.group === 'Comercial' &&
      [
        'cProd',
        'xProd',
        'NCM',
        'CFOP',
        'qCom',
        'uCom',
        'vUnCom',
        'vProd',
        'vDesc',
        'indTot',
        'CEST',
      ].includes(f.tag),
  );
  const fields = group === 'Resumo' ? summary : item.fields.filter((f) => belongs(f, group));
  return (
    <div
      className={'fx-split' + (wide ? ' fx-wide' : '') + (detail ? ' fx-detail' : '')}
      ref={panel}
      style={{ '--panel': width + '%' }}
    >
      <section className="fx-panel fx-left">
        <div className="fx-row">
          <h3>Produtos da nota</h3>
          <small>
            {rows.length} de {data.items.length}
          </small>
        </div>
        {tools}
        <div className="fx-head">
          <span>Item</span>
          <span>Produto</span>
          <span>Total</span>
        </div>
        <ProductList items={rows} active={item} pick={pick} />
      </section>
      <div
        className="fx-divider"
        tabIndex={0}
        role="separator"
        aria-label="Largura da lista de produtos"
        aria-orientation="vertical"
        aria-valuemin={27}
        aria-valuemax={48}
        aria-valuenow={width}
        title="Arraste para ajustar. Clique duas vezes ou pressione Home para restaurar."
        onDoubleClick={() => resize(35)}
        onKeyDown={(e) => {
          if (['Home', 'ArrowLeft', 'ArrowRight'].includes(e.key)) {
            e.preventDefault();
            resize(e.key === 'Home' ? 35 : width + (e.key === 'ArrowLeft' ? -2 : 2));
          }
        }}
        onPointerDown={(e) => e.currentTarget.setPointerCapture(e.pointerId)}
        onPointerMove={(e) => {
          if (e.currentTarget.hasPointerCapture(e.pointerId)) {
            const rect = panel.current.getBoundingClientRect();
            resize((100 * (e.clientX - rect.left)) / rect.width);
          }
        }}
      />
      <section className="fx-panel fx-right">
        <div className="fx-row">
          <button
            className="fx-mobile"
            onClick={() => {
              setDetail(false);
              expand(false);
            }}
          >
            <ChevronLeft />
            Produtos
          </button>
          <div className="fx-grow">
            <small>
              Item {item.n} · {index < 0 ? 'Fora do filtro' : index + 1 + ' de ' + rows.length}
            </small>
            <h3 title={info.xProd}>{info.xProd || 'Produto sem descrição'}</h3>
          </div>
          <button
            aria-label="Item anterior"
            disabled={index <= 0}
            onClick={() => openItem(rows[index - 1], group)}
          >
            <ChevronLeft />
          </button>
          <button
            aria-label="Próximo item"
            disabled={index < 0 || index >= rows.length - 1}
            onClick={() => openItem(rows[index + 1], group)}
          >
            <ChevronRight />
          </button>
          <button
            className="fx-enlarge"
            aria-label={wide ? 'Restaurar inspetor' : 'Ampliar inspetor'}
            onClick={() => expand(!wide)}
          >
            {wide ? <Minimize2 /> : <Maximize2 />}
          </button>
        </div>
        <div className="fx-row fx-meta">
          <span>
            {info.cProd} · CFOP {info.CFOP || '—'} · {amount('qCom', info.qCom)} {info.uCom} ·{' '}
            <b>{money(info.vProd)}</b>
          </span>
          {item.node && (
            <>
              <button onClick={() => xml(item.node)}>XML do item</button>
              <CopyValue title="Copiar XML do item" text={() => fragment(data.source, item.node)} />
            </>
          )}
        </div>
        <div className="fx-inner">
          <div ref={nav} data-scroll="" role="group" aria-label="Menu fiscal" className="fx-scroll fx-menu">
            {menu.map((k) => (
              <button key={k} aria-pressed={k === group} onClick={() => openItem(item, k)}>
                {k}
                {k === 'Conferências' && ' (' + item.checks.length + ')'}
              </button>
            ))}
          </div>
          <div
            key={item.i + group}
            className="fx-scroll fx-body"
            role="region"
            aria-label="Detalhes fiscais"
            ref={content}
            data-scroll=""
            tabIndex={0}
          >
            <h3>
              {group} <small>Item {item.n} · XML</small>
            </h3>
            {item.checks.some((r) => ['difference', 'invalid'].includes(r.state)) &&
              group !== 'Conferências' && (
                <button className="fx-error" onClick={() => openItem(item, 'Conferências')}>
                  Revisar ocorrências deste produto
                </button>
              )}
            {group === 'Conferências' ? (
              <Reviews ctx={ctx} checks={item.checks.map((r) => ({ ...r, item }))} />
            ) : (
              <>
                {group === 'IBS e CBS' && rtc(item.raw)}
                <Fields ctx={ctx} fields={fields} />
                {!fields.length && <button onClick={() => openItem(item, 'Resumo')}>Voltar ao resumo</button>}
              </>
            )}
          </div>
        </div>
      </section>
    </div>
  );
}

function Compare({ ctx, rows, cols, sort, order, grouping, groupKeys, editing, focusGroup }) {
  const { openItem, prefs, save, profile, data } = ctx;
  const [limit, more] = useState(100);
  const widths = prefs.widths || {};
  const groups = useMemo(() => {
    if (!grouping) return null;
    const map = new Map();
    for (const item of rows) {
      const pairs = groupKeys.map((key) => [key, value(item, key, profile)]);
      const id = JSON.stringify(pairs);
      if (!map.has(id)) map.set(id, { pairs, items: [] });
      map.get(id).items.push(item);
    }
    return [...map.values()];
  }, [grouping, rows, groupKeys, profile]);
  const totals = cols.filter(aggregable);
  function total(items, f) {
    return sum(items.map((it) => it.values.get(f.id)?.value));
  }
  const groupValues = (g) => [
    g.items.length,
    ((100 * g.items.length) / rows.length).toFixed(2) + '%',
    money(sum(g.items.map((it) => it.prod.vProd))),
    g.items.reduce(
      (n, it) => n + it.checks.filter((r) => ['difference', 'invalid'].includes(r.state)).length,
      0,
    ),
    ...totals.filter((f) => f.tag !== 'vProd').map((f) => money(total(g.items, f))),
  ];
  const headers = [
    'Produtos',
    'Participação',
    'Bruto',
    'Ocorrências',
    ...totals.filter((f) => f.tag !== 'vProd').map(title),
  ];
  const describe = (g) =>
    g.pairs
      .map(([k, v]) => (k === 'present' ? 'Grupo' : k.split('/').at(-1)) + ' ' + (v ?? 'Ausente'))
      .join(' · ');
  function output() {
    const header = grouping ? ['Agrupamento', ...headers] : ['Item', 'Produto', ...cols.map((f) => f.id)];
    const records = grouping
      ? groups.map((g) => [describe(g), ...groupValues(g)])
      : rows.map((it) => [it.n, it.prod.xProd, ...cols.map((f) => it.values.get(f.id)?.value)]);
    exportView(header, records, 'NF-e-' + profile + (grouping ? '-grupos' : ''));
  }
  const sorted = (key, text) => (
    <button onClick={() => order([key, sort[0] === key ? -sort[1] : 1])}>
      {text}
      <ArrowUpDown />
    </button>
  );
  const body = groups || rows;
  return (
    <>
      <div className="fx-row">
        <small>
          {rows.length} produtos ·{' '}
          {grouping
            ? groups.length + ' grupos'
            : rows.filter((it) => !it.fields.some((f) => belongs(f, profile))).length +
              ' sem dados no perfil'}
        </small>
        <button onClick={output} disabled={!rows.length}>
          <Download />
          Exportar CSV
        </button>
      </div>
      <div
        className="fx-scroll fx-compare"
        role="region"
        tabIndex={0}
        aria-label="Resultados dos produtos"
        data-scroll=""
        onScroll={(e) => {
          const b = e.currentTarget;
          if (b.scrollHeight - b.clientHeight - b.scrollTop < 240 && limit < body.length) more(limit + 100);
        }}
      >
        <table>
          <thead>
            <tr>
              <th scope="col">{grouping ? 'Agrupamento' : sorted('order', 'Item / Produto')}</th>
              {grouping
                ? headers.map((h) => (
                    <th key={h} scope="col">
                      {h}
                    </th>
                  ))
                : cols.map((f) => (
                    <th scope="col" key={f.id} title={f.id} style={{ minWidth: widths[f.id] || 125 }}>
                      {sorted(f.id, title(f))}
                      {editing && (
                        <input
                          aria-label={'Largura ' + title(f)}
                          type="range"
                          min="100"
                          max="360"
                          value={widths[f.id] || 125}
                          onChange={(e) => save({ widths: { ...widths, [f.id]: Number(e.target.value) } })}
                        />
                      )}
                    </th>
                  ))}
            </tr>
          </thead>
          <tbody>
            {body.slice(0, limit).map((it) =>
              grouping ? (
                <tr key={JSON.stringify(it.pairs)}>
                  <th scope="row">
                    <button onClick={() => focusGroup(it.pairs)}>
                      {describe(it)}
                      <ChevronRight />
                    </button>
                    <progress value={it.items.length} max={rows.length} />
                  </th>
                  {groupValues(it).map((v, i) => (
                    <td key={i}>{v}</td>
                  ))}
                </tr>
              ) : (
                <tr key={it.i}>
                  <th scope="row">
                    <button onClick={() => openItem(it, profile)}>
                      {it.n} · {it.prod.xProd || 'Sem descrição'}
                    </button>
                  </th>
                  {cols.map((f) => {
                    const x = it.values.get(f.id);
                    return (
                      <td key={f.id}>
                        {x ? (
                          <button title={x.node.location} onClick={() => openItem(it, profile, x.node)}>
                            {amount(f.tag, x.value)}
                          </button>
                        ) : (
                          '—'
                        )}
                      </td>
                    );
                  })}
                </tr>
              ),
            )}
          </tbody>
          {!grouping && (
            <tfoot>
              <tr>
                <th scope="row">Itens filtrados · {rows.length}</th>
                {cols.map((f) => (
                  <td key={f.id}>{aggregable(f) ? money(total(rows, f)) : '—'}</td>
                ))}
              </tr>
            </tfoot>
          )}
        </table>
        {!body.length && <p className="fx-empty">Nenhum resultado com estes filtros.</p>}
        {limit < body.length && <button onClick={() => more(limit + 100)}>Continuar visualização</button>}
      </div>
      <small>
        NF-e {money(data.info.total?.ICMSTot?.vNF)} · Bruto calculado de todos os produtos{' '}
        {money(data.note.summary[1])} · Bruto filtrado {money(sum(rows.map((it) => it.prod.vProd)))} · Somas
        consideram valores presentes. Traço indica ausência ou soma indisponível.
      </small>
    </>
  );
}

export default function Products({ ctx }) {
  const { data, prefs, save, profile, setProfile, mode, setMode, filter, setFilter } = ctx;
  const { q = '', filters = empty, sort = initialSort, hide = false } = filter;
  const update = (patch) => setFilter({ ...filter, ...patch });
  const [panel, popup] = useState('');
  const [key, choose] = useState('product'),
    [op, operator] = useState('contém'),
    [term, type] = useState('');
  const [keys, group] = useState(['det/prod/CFOP']);
  const [visited, visit] = useState(false);
  const columns = mode || visited || panel === 'filters' ? data.columns : empty;
  const available = profiles.filter((p) => p === 'Comercial' || columns.some((f) => belongs(f, p)));
  const options = columns.filter((f) => belongs(f, profile) && !['xProd', '@nItem'].includes(f.tag));
  const priority = (f) => (defaults.indexOf(f.tag) < 0 ? 10000 : defaults.indexOf(f.tag));
  options.sort((a, b) => priority(a) - priority(b));
  const ids = prefs.columns?.[profile] || options.slice(0, 10).map((f) => f.id);
  const cols = ids.map((id) => options.find((f) => f.id === id)).filter(Boolean);
  const visible = cols.length ? cols : options.slice(0, 10);
  const customize = (next) => save({ columns: { ...prefs.columns, [profile]: next } });
  const rows = useMemo(() => {
    if (!q && !filters.length && !hide && sort[0] === 'order' && sort[1] === 1) return data.items;
    const query = norm(q);
    const out = data.items.filter(
      (it) =>
        (!query || it.search.includes(query)) &&
        (!hide || it.fields.some((f) => belongs(f, profile))) &&
        filters.every(([key, op, v]) => {
          const x = value(it, key, profile);
          if (op === 'ausente') return x == null;
          if (op === 'presente') return x != null;
          if (x == null) return false;
          if (op === 'contém') return norm(x).includes(norm(v));
          if (op === 'exato') return x === v;
          const c = compare(x, v.replace(',', '.'));
          return op === '=' ? c === 0 : op === '>' ? c > 0 : op === '<' ? c < 0 : c !== 0;
        }),
    );
    const [k, d] = sort;
    return out.sort((a, b) => d * compare(value(a, k, profile), value(b, k, profile)));
  }, [data, filters, hide, q, sort, profile]);
  function change(p) {
    setProfile(p);
    choose('product');
    popup('');
    group(['det/prod/CFOP']);
    setFilter({ q, filters: filters.filter(([k]) => k.startsWith('det/prod/')) });
  }
  const fields = (
    <>
      <option value="product">Descrição</option>
      <option value="present">Grupo presente</option>
      <option value="issue">Com inconsistência</option>
      {columns
        .filter((f) => !mode || belongs(f, profile) || f.group === 'Comercial')
        .map((f) => (
          <option key={f.id} value={f.id}>
            {title(f)} · {f.id}
          </option>
        ))}
    </>
  );
  const tools = (
    <div className="fx-row fx-tools">
      <input
        type="search"
        aria-label="Pesquisar itens"
        placeholder="Produto, SKU, CFOP, valor…"
        value={q}
        onChange={(e) => update({ q: e.target.value })}
      />
      <button aria-expanded={panel === 'filters'} onClick={() => popup(panel === 'filters' ? '' : 'filters')}>
        <SlidersHorizontal />
        Filtros{filters.length ? ' (' + filters.length + ')' : ''}
      </button>
      {mode !== 0 && (
        <>
          <label>
            <input type="checkbox" checked={!hide} onChange={() => update({ hide: !hide })} />
            Exibir itens sem dados
          </label>
          {mode === 1 && (
            <button onClick={() => popup(panel === 'cols' ? '' : 'cols')}>
              <Columns3 />
              Colunas
            </button>
          )}
        </>
      )}
      {(q || filters.length > 0 || hide) && <button onClick={() => setFilter({})}>Limpar</button>}
    </div>
  );
  return (
    <div className="fx-panel fx-work">
      <div className="fx-row fx-modes">
        {modes.map((m, i) => {
          const Icon = [PanelLeft, Table2, ChartBar][i];
          return (
            <button
              key={m}
              aria-pressed={mode === i}
              onClick={() => {
                popup('');
                if (i === 1) visit(true);
                setMode(i);
              }}
            >
              <Icon />
              {m}
            </button>
          );
        })}
      </div>
      {mode !== 0 && (
        <>
          <div className="fx-band">
            {available.map((p) => (
              <button key={p} aria-pressed={p === profile} onClick={() => change(p)}>
                {p}
              </button>
            ))}
          </div>
          {tools}
        </>
      )}
      {panel === 'filters' && (
        <form
          className="fx-row fx-controls"
          onSubmit={(e) => {
            e.preventDefault();
            update({ filters: [...filters, [key, op, term]] });
            type('');
          }}
        >
          <select aria-label="Campo de filtro" value={key} onChange={(e) => choose(e.target.value)}>
            {fields}
          </select>
          <select aria-label="Operador" value={op} onChange={(e) => operator(e.target.value)}>
            {['contém', '=', '≠', '>', '<', 'ausente', 'presente'].map((o) => (
              <option key={o}>{o}</option>
            ))}
          </select>
          {!['ausente', 'presente'].includes(op) && (
            <input
              aria-label="Valor do filtro"
              required
              value={term}
              onChange={(e) => type(e.target.value)}
            />
          )}
          <button>Adicionar filtro</button>
          <select
            aria-label="Ordenar por"
            value={sort[0]}
            onChange={(e) => update({ sort: [e.target.value, 1] })}
          >
            <option value="order">Ordem do XML</option>
            {fields}
          </select>
          <button type="button" onClick={() => update({ sort: [sort[0], -sort[1]] })}>
            {sort[1] === 1 ? 'Crescente' : 'Decrescente'}
          </button>
        </form>
      )}
      {!!filters.length && (
        <div className="fx-band">
          {filters.map(([k, o, v], i) => (
            <button key={i} title={k} onClick={() => update({ filters: filters.filter((_, j) => i !== j) })}>
              {k.split('/').at(-1)} {o === 'exato' ? '=' : o} {v}
              <X />
            </button>
          ))}
        </div>
      )}
      {mode === 1 && panel === 'cols' && (
        <div className="fx-scroll fx-options">
          <button
            onClick={() => {
              save({ columns: { ...prefs.columns, [profile]: undefined }, widths: {} });
            }}
          >
            <RotateCcw />
            Restaurar padrão
          </button>
          {[...visible, ...options.filter((f) => !visible.includes(f))].map((f, i) => {
            const list = visible.map((x) => x.id),
              on = list.includes(f.id);
            function move(d) {
              list.splice(i, 1);
              list.splice(i + d, 0, f.id);
              customize(list);
            }
            return (
              <div key={f.id} className="fx-row">
                <label>
                  <input
                    type="checkbox"
                    checked={on}
                    disabled={on && list.length === 1}
                    onChange={() => customize(on ? list.filter((k) => k !== f.id) : [...list, f.id])}
                  />
                  {title(f)} · {f.id}
                </label>
                {on && (
                  <>
                    <button disabled={!i} aria-label={'Subir ' + f.tag} onClick={() => move(-1)}>
                      <ArrowUp />
                    </button>
                    <button
                      disabled={i === list.length - 1}
                      aria-label={'Descer ' + f.tag}
                      onClick={() => move(1)}
                    >
                      <ArrowDown />
                    </button>
                  </>
                )}
              </div>
            );
          })}
        </div>
      )}
      {mode === 2 && (
        <div className="fx-row fx-controls">
          {keys.map((k, i) => (
            <select
              key={i}
              aria-label={'Agrupar por ' + (i + 1)}
              value={k}
              onChange={(e) => group(keys.map((v, j) => (i === j ? e.target.value : v)))}
            >
              {fields}
            </select>
          ))}
          {keys.length < 3 && <button onClick={() => group([...keys, 'present'])}>Adicionar critério</button>}
          {keys.length > 1 && <button onClick={() => group(keys.slice(0, -1))}>Remover critério</button>}
        </div>
      )}
      {!ctx.item ? (
        <p>Nenhum produto no documento.</p>
      ) : (
        <>
          <div hidden={mode !== 0} className="fx-frame">
            <Inspector ctx={ctx} rows={rows} tools={tools} />
          </div>
          {(mode === 1 || visited) && (
            <div hidden={mode !== 1} className="fx-frame">
              <Compare
                ctx={{
                  ...ctx,
                  openItem: (...args) => {
                    visit(true);
                    ctx.openItem(...args);
                  },
                }}
                rows={rows}
                cols={visible}
                editing={panel === 'cols'}
                sort={sort}
                order={(sort) => update({ sort })}
              />
            </div>
          )}
          {mode === 2 && (
            <Compare
              ctx={ctx}
              rows={rows}
              cols={options}
              grouping
              groupKeys={keys}
              focusGroup={(pairs) => {
                update({
                  filters: [...filters, ...pairs.map(([k, v]) => [k, v == null ? 'ausente' : 'exato', v])],
                });
                setMode(1);
              }}
            />
          )}
        </>
      )}
    </div>
  );
}
