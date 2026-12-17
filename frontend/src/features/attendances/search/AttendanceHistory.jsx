import AdvancedFilters from './AdvancedFilters';
import { useState, useEffect, useRef } from 'react';
import {
  PhoneCall,
  Ticket,
  PlusCircle,
  Trash2,
  Search,
  SlidersHorizontal,
  CalendarDays,
  ArrowUpDown,
  X,
  ExternalLink,
  LoaderCircle,
} from 'lucide-react';
import { defaults, fields, sorts, statuses, types, periods, modes, excerpt } from './search';

function chips(f) {
  return [
    [
      'period',
      'Período',
      f.period === 'custom'
        ? f.from.split('-').reverse().join('/') + ' – ' + f.to.split('-').reverse().join('/')
        : periods[f.period],
    ],
    ['categories', 'Categoria', f.categories.join(', ')],
    ['type', 'Tipo', types[f.type]],
    ['status', 'Status', statuses[f.status]],
    ['company', 'Razão social', f.company],
    ['ticket', 'Ticket', f.ticket],
    ['cnpj', 'CNPJ', f.cnpj],
    ['mode', 'Modo', f.mode !== 'smart' && modes[f.mode]],
    ['required', 'Obrigatórias', f.required.join(', ')],
    ['excluded', 'Excluídas', f.excluded.join(', ')],
    ['fields', 'Campos', f.fields.join() !== 'tratativa' && f.fields.map((k) => fields[k]).join(', ')],
  ].filter(([, , v]) => v);
}

function Results({ rows, query, filters, onOpen, onSort }) {
  const [response, setResponse] = useState(null);
  const [attempt, setAttempt] = useState(0);
  const worker = useRef(null);
  useEffect(() => {
    const engine = new Worker(new URL('./search.worker.js', import.meta.url), { type: 'module' });
    worker.current = engine;
    engine.postMessage({ rows });
    return () => engine.terminate();
  }, [rows, attempt]);
  useEffect(() => {
    const engine = worker.current;
    const id = crypto.getRandomValues(new Uint32Array(1))[0];
    const state = { rows, query, filters, attempt, limit: 12 };
    engine.onmessage = ({ data }) => {
      if (data.id === id) setResponse({ ...state, results: data.results });
    };
    engine.onerror = () => setResponse({ ...state, error: true });
    const timer = setTimeout(() => engine.postMessage({ id, query, filters }), 230);
    return () => {
      clearTimeout(timer);
      engine.onmessage = null;
      engine.onerror = null;
    };
  }, [rows, query, filters, attempt]);
  const loading =
    !response ||
    rows !== response.rows ||
    query !== response.query ||
    filters !== response.filters ||
    attempt !== response.attempt;
  const results = loading ? null : response.results;
  const count = results?.length;
  return (
    <>
      <div className="flex flex-wrap gap-4 items-center ml-auto text-sm">
        <span role="status" className="flex items-center gap-2 text-[var(--muted)]">
          {loading ? (
            <>
              <LoaderCircle className="animate-spin" size={18} />
              Pesquisando…
            </>
          ) : response.error ? (
            'Erro na pesquisa'
          ) : count === 1 ? (
            '1 atendimento encontrado'
          ) : (
            count + ' atendimentos encontrados'
          )}
        </span>
        <label className="dh-btn !min-h-9 !py-1.5 text-[var(--teal)]">
          <ArrowUpDown size={18} />
          <select
            aria-label="Ordenação"
            className="bg-transparent"
            value={filters.sort}
            onChange={(e) => onSort(e.target.value)}
          >
            {Object.entries(sorts).map(([k, label]) => (
              <option key={k} value={k}>
                {label}
              </option>
            ))}
          </select>
        </label>
      </div>
      {loading ? null : response.error ? (
        <button className="dh-btn" onClick={() => setAttempt(attempt + 1)}>
          Tentar novamente
        </button>
      ) : !count ? (
        <p className="w-full text-center py-12 text-[var(--muted)]">
          Nenhum atendimento encontrado. Revise a pesquisa ou os filtros.
        </p>
      ) : (
        <div className="dh-results grid w-full gap-4 md:grid-cols-2 xl:grid-cols-3">
          {results.slice(0, response.limit).map(({ index, key }) => {
            const row = rows[index];
            const Icon = row.type === 'phone' ? PhoneCall : Ticket;
            return (
              <article className="dh-card min-w-0 p-5 flex flex-col gap-3" key={row.id}>
                <div className="flex justify-between items-start gap-2">
                  <div>
                    <h3 className="flex items-center gap-2 font-bold text-lg">
                      <Icon size={20} className="text-[var(--teal)]" />
                      Nº {row.number}
                    </h3>
                    <p className="mt-1 text-sm text-[var(--muted)] flex gap-2 items-center">
                      <CalendarDays size={16} />
                      {new Date(row.openedAt).toLocaleString('pt-BR', {
                        timeZone: 'America/Sao_Paulo',
                        dateStyle: 'short',
                        timeStyle: 'short',
                      })}
                    </p>
                  </div>
                  <div className="text-xs grid justify-items-end gap-1.5">
                    <span
                      className={
                        'px-2 py-1 rounded-lg font-bold uppercase ' +
                        (row.status === 'finalized'
                          ? 'bg-emerald-100 text-emerald-900 dark:bg-emerald-900 dark:text-emerald-100'
                          : 'bg-purple-500/10 text-[var(--purple)]')
                      }
                    >
                      {statuses[row.status]}
                    </span>
                    <span className="bg-sky-500/10 rounded-md px-2 py-1">{row.category}</span>
                  </div>
                </div>
                <h4 className="font-bold break-words line-clamp-2">
                  {row.descricao || row.companyName || row.ticket || 'Sem descrição'}
                </h4>
                <p className="text-sm break-words text-[var(--muted)] leading-relaxed line-clamp-3">
                  {key !== 'tratativa' && <strong>{fields[key]} · </strong>}
                  {excerpt(row[key], query, filters).map((p, i) =>
                    p.highlight ? (
                      <mark className="rounded bg-yellow-300 text-slate-950 font-bold" key={i}>
                        {p.text}
                      </mark>
                    ) : (
                      p.text
                    ),
                  )}
                </p>
                <button
                  className="dh-btn mt-auto text-[var(--teal)] !min-h-9 !py-2"
                  onClick={() => onOpen(row)}
                >
                  <ExternalLink size={17} />
                  Abrir atendimento
                </button>
              </article>
            );
          })}
          {count > response.limit && (
            <button
              className="dh-btn col-span-full"
              onClick={() => setResponse({ ...response, limit: response.limit + 12 })}
            >
              Carregar mais
            </button>
          )}
        </div>
      )}
    </>
  );
}

export default function AttendanceHistory({
  categories,
  rows,
  dayRows,
  tab,
  setTab,
  date,
  setDate,
  onNew,
  onOpen,
  onDeleteAll,
  children,
  loadState,
  retry,
}) {
  const [query, setQuery] = useState('');
  const [applied, setApplied] = useState(null);
  const [advanced, setAdvanced] = useState(false);
  const input = useRef(null);
  const active = !!query.trim() || !!applied;
  const filters = applied ?? defaults;
  const labels = chips(filters);
  function choose(type) {
    setTab(type);
    if (active) setApplied({ ...filters, type });
  }
  function clear() {
    setApplied(null);
    setQuery('');
  }
  return (
    <section className="dh space-y-5">
      <div className="flex flex-wrap items-center gap-3">
        <div className="flex bg-slate-200/70 dark:bg-slate-800 p-1 rounded-2xl">
          {Object.entries(types).map(([type, label]) => {
            const Icon = type === 'phone' ? PhoneCall : Ticket;
            const selected = active ? filters.type === type : tab === type;
            return (
              <button
                key={type}
                aria-pressed={selected}
                onClick={() => choose(type)}
                className={
                  'flex gap-2 px-4 py-2 items-center font-bold text-sm rounded-xl ' +
                  (selected ? 'bg-[var(--surface)] shadow-sm text-[var(--teal)]' : 'text-[var(--muted)]')
                }
              >
                <Icon size={18} />
                {label}
              </button>
            );
          })}
        </div>
        <div className={'dh-search ' + (active ? 'dh-searching' : '')}>
          <Search size={21} className="shrink-0 text-[var(--teal)]" />
          <input
            ref={input}
            type="text"
            maxLength={300}
            aria-label="Pesquisar nas tratativas"
            placeholder="Pesquisar nas tratativas..."
            className="min-w-0 flex-1 bg-transparent !outline-none"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Escape') clear();
            }}
          />
          {query && (
            <button
              aria-label="Limpar busca"
              onClick={() => {
                setQuery('');
                input.current.focus();
              }}
            >
              <X size={19} />
            </button>
          )}
          <button
            className="relative px-3 border-l border-[var(--line)] text-[var(--teal)]"
            aria-label="Filtros avançados"
            title="Filtros avançados"
            onClick={() => setAdvanced(true)}
          >
            <SlidersHorizontal size={21} />
            {active && (
              <span className="absolute -right-2 -top-4 rounded-full bg-teal-700 text-white text-xs w-5 h-5 grid place-items-center">
                {labels.length}
              </span>
            )}
          </button>
        </div>
        <input
          aria-label="Data dos atendimentos"
          type="date"
          className="dh-btn min-w-0"
          value={
            active
              ? filters.period === 'custom' && filters.from === filters.to
                ? filters.from
                : ''
              : date
          }
          onChange={(e) => {
            if (e.target.value) {
              setDate(e.target.value);
              if (active)
                setApplied({ ...filters, period: 'custom', from: e.target.value, to: e.target.value });
            }
          }}
        />
        {!active && dayRows.length > 0 && (
          <button className="dh-btn dh-soft-delete" onClick={onDeleteAll}>
            <Trash2 size={17} />
            Excluir todos
          </button>
        )}
        <button className="dh-btn dh-primary" onClick={onNew}>
          <PlusCircle size={18} />
          Novo
        </button>
      </div>
      {loadState === 'failed' ? (
        <div role="alert">
          Não foi possível carregar os atendimentos.{' '}
          <button className="dh-btn" onClick={retry}>
            Tentar novamente
          </button>
        </div>
      ) : loadState === 'loading' ? (
        <p role="status">Carregando atendimentos…</p>
      ) : active ? (
        <div className="flex flex-wrap items-center gap-2">
          {labels.map(([k, label, value]) => (
            <button
              key={k}
              className="dh-chip"
              aria-label={
                k === 'period' && filters.period === 'all'
                  ? 'Restringir à data selecionada'
                  : 'Remover filtro ' + label
              }
              onClick={() => {
                if (k === 'period' && filters.period === 'all') {
                  setApplied({ ...filters, period: 'custom', from: date, to: date });
                  return;
                }
                const next = { ...filters, [k]: defaults[k] };
                setApplied(next);
              }}
            >
              <span>
                {label}: {value}
              </span>
              <X size={15} />
            </button>
          ))}
          <button
            className="flex gap-2 items-center text-sm text-[var(--teal)] font-semibold px-2"
            onClick={clear}
          >
            <Trash2 size={16} />
            Limpar filtros
          </button>
          <Results
            rows={rows}
            query={query.trim()}
            filters={filters}
            onOpen={onOpen}
            onSort={(sort) => setApplied({ ...filters, sort })}
          />
        </div>
      ) : (
        children
      )}
      {advanced && (
        <AdvancedFilters
          query={query}
          filters={filters}
          categories={[
            ...new Set([...categories, ...rows.map((row) => row.category).filter(Boolean)]),
          ].sort((a, b) => a.localeCompare(b, 'pt-BR'))}
          count={(f) => chips(f).length}
          onDismiss={() => setAdvanced(false)}
          onApply={(draft) => {
            setApplied(draft);
            if (draft.type) setTab(draft.type);
            setAdvanced(false);
          }}
        />
      )}
    </section>
  );
}
