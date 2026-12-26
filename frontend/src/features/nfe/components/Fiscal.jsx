import React, { useState, useRef, useContext } from 'react';
import { Copy, Check, ChevronDown, CheckCircle2, AlertTriangle, Info, CircleX } from 'lucide-react';
import { AnchoredPopover } from '../../../shared/components/AnchoredPopover';
import { Mode, Catalog, Layout, labels, display } from './values';
export function CopyValue({ text, title = 'Copiar', caption }) {
  const [done, set] = useState(false);
  if (!text) return null;
  return (
    <button
      type="button"
      title={title}
      aria-label={title}
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(typeof text === 'function' ? text() : text);
          set(true);
          setTimeout(() => set(false), 1400);
        } catch {
          set('erro');
        }
      }}
    >
      {done === true ? <Check /> : <Copy />}
      {done === 'erro' ? 'Falha ao copiar' : caption}
    </button>
  );
}
export function Menu({ icon: Icon, label, children }) {
  const anchor = useRef(null),
    [open, set] = useState(false);
  return (
    <>
      <button ref={anchor} aria-expanded={open} onClick={() => set(!open)}>
        {React.createElement(Icon)}
        {label}
      </button>
      {open && (
        <AnchoredPopover className="nf nf-menu" anchor={anchor} focus onDismiss={() => set(false)}>
          {children}
        </AnchoredPopover>
      )}
    </>
  );
}
export function Section({ title, icon: Icon, children, initial = true, id }) {
  return (
    <details id={id} className="nf-section" open={initial}>
      <summary>
        {Icon && <Icon />}
        {title}
        <ChevronDown className="ml-auto" />
      </summary>
      <div>{children}</div>
    </details>
  );
}
export function Metric({ title, value, caption, icon: Icon, active }) {
  return (
    <div className={'nf-metric ' + (active ? 'nf-active' : '')}>
      {Icon && <Icon />}
      <div>
        <small>{title}</small>
        <strong>{value}</strong>
        <small>{caption}</small>
      </div>
    </div>
  );
}

export function Fields({ data, path = '', skip = '', only, inline = false }) {
  const layout = useContext(Layout);
  const applies = (field) => !layout || field.versions.some((rev) => {
    if (layout === '2.00') return rev === 'p6v';
    if (layout === '3.10') return rev === 'p8i2';
    return layout === '4.00' && rev !== 'p6v' && rev !== 'p8i2';
  });
  const full = useContext(Mode),
    schema = useContext(Catalog);
  if (!data || typeof data !== 'object') return null;
  const fields = schema[path] || {};
  const keys = only ? only.split(' ') : [...new Set([...Object.keys(fields), ...Object.keys(data)])];
  const selected = keys.filter(
    (k) =>
      !skip.split(' ').includes(k) &&
      (Object.hasOwn(data, k) || (full && !inline && fields[k] && applies(fields[k]) && !fields[k].choice && !fields[k].group)),
  );
  return (
    <div className="nf-grid">
      {selected.map((k) => {
        const v = data[k],
          p = path + '/' + k,
          label = (Object.hasOwn(labels, k) && labels[k]) || fields[k]?.label || k;
        if (Array.isArray(v))
          return (
            <div key={k} className="nf-all nf-scroll">
              <b>{label}</b>
              <table>
                <tbody>
                  {v.map((x, i) => (
                    <tr key={i}>
                      <th>{i + 1}</th>
                      <td>{typeof x === 'object' ? <Fields data={x} path={p} /> : display(k, x)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          );
        if (v && typeof v === 'object')
          return (
            <div key={k} className="nf-all">
              <h4>{label}</h4>
              <Fields data={v} path={p} />
            </div>
          );
        return (
          <div
            key={k}
            title={
              fields[k]?.versions
                ? [
                    p,
                    fields[k].type,
                    fields[k].versions.join(', '),
                    fields[k].precision == null ? '' : 'Até ' + fields[k].precision + ' casas decimais',
                  ]
                    .filter(Boolean)
                    .join(' - ')
                : p
            }
            className={String(v).length > 64 ? 'nf-all' : ''}
          >
            <small>{label}</small>
            <span className={v == null ? 'opacity-70' : 'font-semibold'}>{display(k, v)}</span>
          </div>
        );
      })}
    </div>
  );
}
export function Compare({ columns, rows, className }) {
  return (
    <div className="nf-scroll">
      <table className={className}>
        <thead>
          <tr>
            {columns.map((c) => (
              <th key={c}>{c}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map(([title, ...cells], i) => (
            <tr key={i}>
              <td>{title}</td>
              {cells.map((v, j) => (
                <td key={j}>{v ?? 'Não informado'}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
export function Checks({ rows = [] }) {
  return (
    <Compare
      className="nf-checks"
      columns={['Conferência', 'Valor informado', 'Valor calculado', 'Diferença']}
      rows={rows.map((r) => {
        const Icon = { match: CheckCircle2, difference: AlertTriangle, invalid: CircleX }[r.state] || Info;
        return [
          <span className="nf-check-label relative flex gap-2">
            <Icon className={r.state === 'difference' ? 'text-amber-600' : ''} />
            <span>
              <span className="sr-only">
                {{ match: 'Confere', difference: 'Divergência', invalid: 'Inválido' }[r.state] || 'Não conferido'}{' '}
              </span>
              {r.label}{r.state === 'unavailable' && <small className="block">Não conferido · {r.reason || 'Dados insuficientes'}</small>}{r.reference && <small className="block">{r.reference}{r.tolerance && ' · tolerância de ±' + r.tolerance.replace('.',',')}</small>}
            </span>
          </span>,
          ...[r.actual, r.calculated, r.difference].map((value, index) =>
            <span className="nf-check-value tabular-nums">
              <span aria-hidden="true">{['Valor informado', 'Valor calculado', 'Diferença'][index]}</span>
              {value ?? 'Não informado'}
            </span>
          ),
        ];
      })}
    />
  );
}
