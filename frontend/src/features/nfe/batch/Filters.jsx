import { useState } from 'react';
import { X, Plus } from 'lucide-react';
import { options, titles, metrics } from './config';
export function SelectFields({ config, kind, change }) {
  const [q, set] = useState('');
  const vals = config[kind],
    item = config.scope === 'item';
  const available = (kind === 'metrics' ? metrics : options).filter((k) =>
    kind === 'metrics' ? item === k.startsWith('infNFe/det/') : item || !k.startsWith('infNFe/det/'),
  );
  const choices = available.filter(
    (k) => (titles[k] + ' ' + k).toLowerCase().includes(q.toLowerCase()) && !vals.includes(k),
  );
  return (
    <div className="space-y-2">
      {vals.map((k) => (
        <button key={k} title={k} onClick={() => change({ [kind]: vals.filter((x) => x !== k) })}>
          {titles[k]}
          <X />
        </button>
      ))}
      {(kind !== 'groups' || vals.length < 3) && (
        <>
          <input placeholder="Pesquisar campo ou grupo" value={q} onChange={(e) => set(e.target.value)} />
          <select
            aria-label={'Adicionar ' + kind}
            value=""
            onChange={(e) => {
              change({ [kind]: [...vals, e.target.value] });
              set('');
            }}
          >
            <option disabled value="">
              Adicionar campo
            </option>
            {choices.map((k) => (
              <option value={k} key={k}>
                {titles[k]} - {k}
              </option>
            ))}
          </select>
        </>
      )}
    </div>
  );
}
export function Filters({ config, change }) {
  const { filters, logic } = config;
  const [q, set] = useState('');
  const patch = (i, p) => change({ filters: filters.map((f, j) => (i === j ? { ...f, ...p } : f)) });
  return (
    <div className="space-y-2">
      <select aria-label="Combinação" value={logic} onChange={(e) => change({ logic: e.target.value })}>
        <option value="AND">Todas as condições (E)</option>
        <option value="OR">Qualquer condição (OU)</option>
      </select>
      {filters.map((f, i) => (
        <div className="space-y-1" key={i}>
          <div className="nf-row">
            <b title={f.key}>{titles[f.key]}</b>
            <button
              aria-label="Remover filtro"
              onClick={() => change({ filters: filters.filter((_, j) => i !== j) })}
            >
              <X />
            </button>
          </div>
          <select
            aria-label="Condição"
            value={f.op}
            onChange={(e) => patch(i, { op: e.target.value, parameter: false, value: '', end: '' })}
          >
            {Object.entries({
              eq: 'Igual',
              ne: 'Diferente',
              present: 'Informado',
              missing: 'Ausente',
              zero: 'Zero explícito',
              range: 'Entre',
              list: 'Lista separada por ;',
            }).map(([k, t]) => (
              <option key={k} value={k}>
                {t}
              </option>
            ))}
          </select>
          {['eq', 'ne', 'range', 'list'].includes(f.op) && (
            <input
              placeholder={f.parameter ? 'Parâmetro obrigatório' : 'Valor'}
              value={f.value || ''}
              onChange={(e) => patch(i, { value: e.target.value })}
            />
          )}
          {f.op === 'range' && (
            <input
              placeholder="Até"
              value={f.end || ''}
              onChange={(e) => patch(i, { end: e.target.value })}
            />
          )}
        </div>
      ))}
      <label>
        <Plus />
        Novo filtro
      </label>
      <input type="search" placeholder="Buscar campo" value={q} onChange={(e) => set(e.target.value)} />
      <select
        aria-label="Campo do filtro"
        value=""
        onChange={(e) => {
          change({ filters: [...filters, { key: e.target.value, op: 'eq', value: '' }] });
          set('');
        }}
      >
        <option value="" disabled>
          Escolher campo
        </option>
        {options
          .filter(
            (k) =>
              (config.scope === 'item' || !k.startsWith('infNFe/det/')) &&
              (titles[k] + ' ' + k).toLowerCase().includes(q.toLowerCase()),
          )
          .map((k) => (
            <option value={k} key={k}>
              {titles[k]} - {k}
            </option>
          ))}
      </select>
    </div>
  );
}
