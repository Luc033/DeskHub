import React, { useState, useMemo, useEffect } from 'react';
import {
  Search,
  ListFilter,
  Columns3,
  ChevronsDown,
  ChevronsUp,
  ChevronDown,
  ChevronUp,
  Package,
  ShoppingCart,
  Tag,
  Wallet,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react';
import { titles } from '../batch/config';
import ItemDetails from '../items/ItemDetails';
import { Menu, Metric } from '../components/Fiscal';
import { display, list, at } from '../components/values';
const base = [
  ['@nItem', 'Item', 56],
  ['prod/cProd', 'Código', 110],
  ['prod/xProd', 'Produto ou serviço', 240],
  ['prod/NCM', 'NCM', 100],
  ['prod/CFOP', 'CFOP', 80],
  ['prod/uCom', 'Unidade', 80],
  ['prod/qCom', 'Quantidade', 110],
  ['prod/vUnCom', 'Valor unitário', 140],
  ['prod/vDesc', 'Desconto', 110],
  ['prod/vProd', 'Valor bruto', 130],
];
function fieldName(k) {
  return titles['infNFe/det/' + k] || k.split('/').at(-1);
}
function compare(a, b, k) {
  const x = String(a ?? ''),
    y = String(b ?? '');
  if (/^[vpq][A-Z]/.test(k.split('/').at(-1)) && [x, y].every((v) => /^-?[0-9]+(?:[.,][0-9]+)?$/.test(v))) {
    const normalize = (v) => {
      const [n, d = ''] = v.split(/[.,]/);
      return BigInt(n + d.padEnd(10, '0').slice(0, 10));
    };
    const diff = normalize(x) - normalize(y);
    return diff < 0 ? -1 : diff > 0 ? 1 : 0;
  }
  return x.localeCompare(y, 'pt-BR', { numeric: true });
}
function matches(row, i, note, { key, op, value }) {
  if (key === 'difference') return note.checks.items[i].some((c) => c.state === 'difference');
  const raw = at(row, key);
  if (op === 'missing') return raw == null;
  if (op === 'present') return raw != null;
  if (raw == null) return false;
  const sign = compare(raw, value, key);
  return op === 'eq' ? sign === 0 : op === 'ne' ? sign !== 0 : op === 'gt' ? sign > 0 : sign < 0;
}
function collect(obj, s, p = '') {
  for (const [k, v] of Object.entries(obj))
    if (v && typeof v === 'object') {
      s.add(p + k + '/');
      if (!Array.isArray(v)) collect(v, s, p + k + '/');
    } else s.add(p + k);
}
export default function Items({ note, info, item }) {
  const data = useMemo(() => list(info.det), [info]);
  const idx = data.findIndex((x) => x['@nItem'] === String(item));
  const [q, search] = useState(''),
    [colQ, find] = useState(''),
    [extra, show] = useState([]),
    [page, go] = useState(Math.max(0, Math.floor(idx / 25))),
    [size, resize] = useState(25),
    [open, expand] = useState(idx < 0 ? [] : [idx]),
    [sort, order] = useState(['@nItem', 1]),
    [filter, set] = useState(''),
    [term, choose] = useState(''),
    [op, operator] = useState('eq'),
    [rules, update] = useState([]);
  const paths = useMemo(() => {
    const s = new Set();
    data.forEach((x) => collect(x, s));
    return [...s].sort();
  }, [data]);
  const groups = useMemo(() => {
    const map = new Map();
    for (const k of paths) {
      if (
        k.endsWith('/') ||
        base.some((x) => x[0] === k) ||
        !(fieldName(k) + ' ' + k).toLowerCase().includes(colQ.toLowerCase())
      )
        continue;
      const group = k.split('/').slice(0, -1).join('/') || 'Item';
      if (!map.has(group)) map.set(group, []);
      map.get(group).push(k);
    }
    return [...map];
  }, [paths, colQ]);
  const cols = [...base, ...extra.map((k) => [k, fieldName(k), 160])];
  useEffect(() => {
    if (idx >= 0) document.getElementById('item-' + idx)?.scrollIntoView({ block: 'center' });
  }, [idx]);
  const rows = useMemo(
    () =>
      data
        .map((row, i) => ({ row, i }))
        .filter(
          ({ row, i }) =>
            (!q ||
              [row['@nItem'], ...Object.values(row.prod || {})]
                .join(' ')
                .toLowerCase()
                .includes(q.toLowerCase())) &&
            rules.every((rule) => matches(row, i, note, rule)),
        )
        .sort((a, b) => sort[1] * compare(at(a.row, sort[0]), at(b.row, sort[0]), sort[0])),
    [data, rules, note, q, sort],
  );
  const visible = rows.slice(page * size, (page + 1) * size),
    all = visible.length > 0 && visible.every((x) => open.includes(x.i));
  return (
    <>
      <div className="nf-metrics">
        {['Total de itens', 'Produtos e serviços', 'Descontos', 'Valor após descontos'].map((t, i) => (
          <Metric
            key={t}
            title={t}
            value={i ? display('vProd', note.summary[i]) : note.summary[i]}
            caption={i && note.summary[i] != null ? 'Calculado pelos itens' : undefined}
            active={i === 3}
            icon={[Package, ShoppingCart, Tag, Wallet][i]}
          />
        ))}
      </div>
      <div className="nf-row">
        <Search />
        <input
          className="flex-1 min-w-40"
          aria-label="Pesquisar itens"
          placeholder="Item, código, descrição, NCM, CFOP ou GTIN"
          value={q}
          onChange={(e) => {
            search(e.target.value);
            go(0);
          }}
        />
        <Menu label={rules.length ? 'Filtros (' + rules.length + ')' : 'Filtros'} icon={ListFilter}>
          <select
            aria-label="Campo fiscal"
            value={filter}
            onChange={(e) => {
              set(e.target.value);
              choose('');
              operator(e.target.value.endsWith('/') ? 'present' : 'eq');
            }}
          >
            <option value="">Escolher campo</option>
            <option value="difference">Diferença matemática</option>
            {paths.map((k) => (
              <option key={k} value={k}>
                {k.endsWith('/') ? 'Grupo ' + k : fieldName(k) + ' - ' + k}
              </option>
            ))}
          </select>
          {filter && filter !== 'difference' && (
            <>
              <select aria-label="Comparação" value={op} onChange={(e) => operator(e.target.value)}>
                {Object.entries({
                  present: 'Informado',
                  missing: 'Ausente',
                  ...(!filter.endsWith('/')
                    ? { eq: 'Igual', ne: 'Diferente', gt: 'Maior', lt: 'Menor' }
                    : {}),
                }).map(([v, t]) => (
                  <option key={v} value={v}>
                    {t}
                  </option>
                ))}
              </select>
              {!['present', 'missing'].includes(op) && (
                <input aria-label="Valor do filtro" placeholder="Valor" value={term} onChange={(e) => choose(e.target.value)} />
              )}
            </>
          )}
          <button
            disabled={
              !filter || (filter !== 'difference' && !term.trim() && !['missing', 'present'].includes(op))
            }
            onClick={() => {
              update([...rules, { key: filter.replace(/\/$/, ''), op, value: term.trim() }]);
              go(0);
              set('');
              choose('');
            }}
          >
            Aplicar filtro
          </button>
        </Menu>
        <Menu label="Colunas" icon={Columns3}>
          <input
            type="search"
            value={colQ}
            aria-label="Pesquisar grupo ou campo" placeholder="Pesquisar grupo ou campo"
            onChange={(e) => find(e.target.value)}
          />
          {groups.map(([category, fields]) => (
            <details key={category} open={!!colQ}>
              <summary>{category}</summary>
              {fields.map((k) => (
                <label key={k} title={k}>
                  <input
                    type="checkbox"
                    checked={extra.includes(k)}
                    onChange={() => show(extra.includes(k) ? extra.filter((x) => x !== k) : [...extra, k])}
                  />
                  {fieldName(k)}
                </label>
              ))}
            </details>
          ))}
        </Menu>
        <button onClick={() => expand(all ? [] : visible.map((x) => x.i))}>
          {all ? <ChevronsUp /> : <ChevronsDown />}
          {all ? 'Recolher' : 'Expandir'} itens
        </button>
      </div>
      {rules.length > 0 && (
        <div className="nf-row">
          {rules.map((r, i) => (
            <button
              key={i}
              onClick={() => {
                update(rules.filter((_, j) => j !== i));
                go(0);
              }}
            >
              {r.key === 'difference'
                ? 'Diferença matemática'
                : fieldName(r.key) +
                  ' ' +
                  { eq: '=', ne: '≠', gt: '>', lt: '<', present: 'informado', missing: 'ausente' }[r.op] +
                  ' ' +
                  r.value}{' '}
              ×
            </button>
          ))}
          <button
            onClick={() => {
              update([]);
              go(0);
            }}
          >
            Limpar filtros
          </button>
        </div>
      )}
      <div className="nf-scroll">
        <table style={{ minWidth: cols.reduce((s, c) => s + c[2], 48) }}>
          <thead>
            <tr>
              {cols.map(([k, label, w]) => (
                <th scope="col" style={{ width: w }} key={k} title={k}
                    aria-sort={sort[0] === k ? (sort[1] === 1 ? 'ascending' : 'descending') : undefined}>
                  <button className="!border-0 !p-0" onClick={() => {go(0); order([k, k === sort[0] ? -sort[1] : 1]);}}>
                    {label}
                  </button>
                </th>
              ))}
              <th scope="col" className="relative w-12"><span className="sr-only">Detalhes</span></th>
            </tr>
          </thead>
          <tbody>
            {visible.map(({ row, i }) => (
              <React.Fragment key={i}>
                <tr id={'item-' + i}>
                  {cols.map(([k]) => (
                    <td key={k}>{display(k.split('/').at(-1), at(row, k))}</td>
                  ))}
                  <td>
                    <button
                      aria-label={'Detalhar item ' + row['@nItem']}
                      aria-expanded={open.includes(i)}
                      onClick={() => expand(open.includes(i) ? open.filter((x) => x !== i) : [...open, i])}
                    >
                      {open.includes(i) ? <ChevronUp /> : <ChevronDown />}
                    </button>
                  </td>
                </tr>
                {open.includes(i) && (
                  <tr>
                    <td colSpan={cols.length + 1}>
                      <ItemDetails row={row} index={i} note={note} />
                    </td>
                  </tr>
                )}
              </React.Fragment>
            ))}
          </tbody>
        </table>
      </div>
      <div className="nf-row">
        {rows.length} {rows.length === 1 ? 'item encontrado' : 'itens encontrados'}
        <select
          aria-label="Itens por página"
          value={size}
          onChange={(e) => {
            resize(+e.target.value);
            go(0);
          }}
        >
          {[25, 50, 100].map((n) => (
            <option key={n}>{n}</option>
          ))}
        </select>
        <button disabled={!page} aria-label="Anterior" onClick={() => go(page - 1)}>
          <ChevronLeft />
        </button>
        {page + 1}
        <button disabled={(page + 1) * size >= rows.length} aria-label="Próxima" onClick={() => go(page + 1)}>
          <ChevronRight />
        </button>
      </div>
    </>
  );
}
