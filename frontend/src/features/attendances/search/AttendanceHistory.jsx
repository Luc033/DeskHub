import { LoadingIndicator, Skeleton, SkeletonList } from '../../../shared/components/LoadingIndicator';
import { useSelection } from '../useSelection';
import { CardAction } from '../Selection';
import '../new.css';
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
} from 'lucide-react';
import { defaults, fields, sorts, statuses, types, periods, chips, restrictive } from './search';
import { useAttendanceSearch } from './useAttendanceSearch';
import { apiCall } from '../../../lib/api';
function Results({ search, filters, onSort, onOpen, selection }) {
  const { items, loading, total: count, error, retry, more, nextCursor } = search;
  return (
    <>
      <div className="flex flex-wrap gap-4 items-center ml-auto text-sm">
        <span role="status" className="flex items-center gap-2 text-[var(--muted)]">
          {loading ? (
            <span className="sr-only">Pesquisando atendimentos</span>
          ) : error ? (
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
      {error && (
        <div role="alert">
          {error}{' '}
          <button className="dh-btn" onClick={retry}>
            Tentar novamente
          </button>
        </div>
      )}
      {!loading && !error && !count && (
        <p className="w-full text-center py-10">
          Nenhum atendimento encontrado. Revise a pesquisa ou os filtros.
        </p>
      )}
      <div aria-busy={loading} className="dh-results grid w-full gap-4 md:grid-cols-2 xl:grid-cols-3">
        {loading && !items.length && [1, 2, 3].map((k) => <Skeleton key={k} />)}
        {items.map((row) => {
          const Icon = row.type === 'phone' ? PhoneCall : Ticket;
          return (
            <article
              data-picked={selection.active ? selection.selected(row.id) : undefined}
              onClick={() => selection.active ? selection.toggle(row.id) : onOpen(row)}
              className={
                'dh-card cursor-pointer min-w-0 p-5 flex flex-col gap-3 ' +
                (row.status === 'in_progress' ? 'progress' : '')
              }
              key={row.id}
            >
              <div className="flex justify-between items-start gap-2">
                <div>
                  <h3 className="flex flex-wrap items-center gap-2 font-bold text-lg">
                    <Icon size={20} className="text-[var(--teal)]" />
                    Nº {row.dailyNumber}
                  </h3>
                </div>
                <CardAction selection={selection} row={row} remove={() => onOpen(row, true)} />
              </div>
              <div className="text-xs flex flex-wrap items-center gap-2">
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
                <span className="bg-sky-500/10 rounded-md px-2 py-1 break-all">{row.category}</span>
              </div>
              <h4 className="font-bold break-words line-clamp-2">{row.descricao || 'Sem descrição'}</h4>
              <small className="break-words empty:hidden">
                {[row.clientName, row.companyName, row.cnpj, row.ticket && row.ticket !== '#' && `Ticket ${row.ticket}`]
                  .filter(Boolean)
                  .join(' · ')}
              </small>
              {row.match && (
                <p className="rounded-xl p-3 bg-[var(--soft)] text-sm break-words text-[var(--muted)] leading-relaxed line-clamp-3">
                  {row.match && <strong>{fields[row.match.field]} · </strong>}
                  {row.approximate && 'Aproximado · '}
                  {row.synonym && 'Sinônimo · '}
                  {row.match?.parts.map((p, i) =>
                    p.highlight ? (
                      <mark className="rounded bg-yellow-300 text-slate-950 font-bold" key={i}>
                        {p.text}
                      </mark>
                    ) : (
                      p.text
                    ),
                  )}
                </p>
              )}
              <footer className="mt-auto border-t border-[var(--line)] pt-3 text-xs text-[var(--muted)] space-y-1">
                {[
                  [row.openedAt, 'Criado'],
                  [row.closedAt, 'Finalizado'],
                ].map(
                  ([date, label]) =>
                    date && (
                      <p className="flex items-center gap-2" key={label}>
                        <CalendarDays size={15} />
                        {label} em{' '}
                        {new Date(date).toLocaleString('pt-BR', {
                          timeZone: 'America/Sao_Paulo',
                          dateStyle: 'short',
                          timeStyle: 'short',
                        })}
                      </p>
                    ),
                )}
              </footer>
              {!selection.active && (
                <button type="button" className="dh-btn text-[var(--teal)] !min-h-9 !py-2">
                  <ExternalLink size={17} />
                  Abrir atendimento
                </button>
              )}
            </article>
          );
        })}
        {nextCursor && !loading && (
          <button className="dh-btn col-span-full" onClick={more}>
            Carregar mais resultados
          </button>
        )}
      </div>
    </>
  );
}
export default function AttendanceHistory({
  categories,
  revision,
  onDelete,
  dayRows,
  tab,
  setTab,
  date,
  setDate,
  onNew,
  onOpen,
  onBatch,
  children,
  loadState,
  retry,
}) {
  const [request, setRequest] = useState({ query: '', filters: defaults });
  const { query, filters } = request;
  const [advanced, setAdvanced] = useState(false);
  const [expanded, expand] = useState(false);
  const [message, inform] = useState('');
  const [historical, setHistorical] = useState([]);
  const input = useRef(null),
    opener = useRef(null),
    pending = useRef(null);
  const active = !!query.trim() || restrictive(filters);
  const labels = chips(filters);
  const search = useAttendanceSearch(request, active, revision);
  const selection = useSelection(
    active ? search.items || [] : dayRows,
    request,
    revision,
    date,
    tab,
    active ? !!(search.loading || search.error) : loadState !== 'ready',
    onBatch,
  );
  function apply(filters) {
    setRequest({ filters, query });
  }
  function clear() {
    inform('');
    setRequest({ filters: defaults, query: '' });
    expand(false);
    opener.current?.focus();
  }
  useEffect(() => {
    if (!advanced) return;
    const ctl = new AbortController();
    apiCall('/api/attendances/categories', { signal: ctl.signal })
      .then((r) => {
        if (!r.ok) throw new Error();
        return r.json();
      })
      .then(setHistorical)
      .catch(() => {
        if (!ctl.signal.aborted) setHistorical(null);
      });
    return () => ctl.abort();
  }, [advanced]);
  useEffect(() => () => pending.current?.abort(), [request]);
  const [opening, setOpening] = useState(false);
  async function detail(row, remove = false) {
    setOpening(true);
    pending.current?.abort();
    const ctl = new AbortController();
    pending.current = ctl;
    inform('');
    try {
      const r = await apiCall('/api/attendances/' + encodeURIComponent(row.id), { signal: ctl.signal });
      if (r.status === 404) {
        inform('Atendimento indisponível. Resultados atualizados.');
        search.retry();
        return;
      }
      if (!r.ok) throw new Error();
      const data = await r.json();
      if (!ctl.signal.aborted) (remove ? onDelete : onOpen)(data);
    } catch {
      if (!ctl.signal.aborted) inform('Falha ao abrir atendimento. Tente novamente.');
    } finally {
      if (pending.current === ctl) setOpening(false);
    }
  }
  return (
    <section className="dh space-y-5">
      <div className="flex flex-wrap items-center gap-3">
        <div className="flex bg-slate-200/70 dark:bg-slate-800 p-1 rounded-2xl">
          {Object.entries(types).map(([type, label]) => {
            const Icon = type === 'phone' ? PhoneCall : Ticket;
            const selected = tab === type;
            return (
              <button
                key={type}
                aria-pressed={selected}
                disabled={active}
                onClick={() => setTab(type)}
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

        <div className={'dh-search ' + (expanded ? 'dh-searching' : 'dh-collapsed')}>
          <button
            ref={opener}
            title="Pesquisar atendimentos"
            aria-label="Pesquisar atendimentos"
            aria-expanded={expanded}
            onClick={() => {
              expand(true);
              requestAnimationFrame(() => input.current?.focus());
            }}
          >
            <Search size={21} className="text-[var(--teal)]" />
          </button>
          {expanded && (
            <>
              <input
                ref={input}
                maxLength={300}
                aria-label="Pesquisa histórica"
                placeholder="Pesquisar atendimentos..."
                className="min-w-0 flex-1 bg-transparent !outline-none"
                value={query}
                onChange={(e) => setRequest({ filters, query: e.target.value, delay: true })}
                onKeyDown={(e) => {
                  if (e.key === 'Escape') clear();
                  if (e.key === 'Enter' && request.delay && search.loading && !search.sent())
                    apply(filters);
                }}
              />
              {query && (
                <button
                  aria-label="Limpar busca"
                  onClick={() => {
                    setRequest({ query: '', filters });
                    input.current.focus();
                  }}
                >
                  <X size={18} />
                </button>
              )}
              {search.loading && <LoadingIndicator size="sm" tone="teal" label="" />}
              <button
                className="relative px-3 border-l border-[var(--line)] text-[var(--teal)]"
                aria-label="Filtros avançados"
                title="Filtros avançados"
                onClick={() => setAdvanced(true)}
              >
                <SlidersHorizontal size={21} />
                {labels.length > 0 && (
                  <span className="absolute -right-2 -top-4 rounded-full bg-teal-700 text-white text-xs w-5 h-5 grid place-items-center">
                    {labels.length}
                  </span>
                )}
              </button>
            </>
          )}
        </div>
        <input
          aria-label="Data dos atendimentos"
          type="date"
          className="dh-btn min-w-0"
          disabled={active}
          value={date}
          onChange={(e) => {
            if (e.target.value) setDate(e.target.value);
          }}
        />
        {selection.button}
        <button
          className="dh-btn dh-primary dh-new"
          onAnimationEnd={(e) => {
            if (e.target === e.currentTarget) e.currentTarget.classList.remove('pulse');
          }}
          onClick={(e) => {
            if (!matchMedia('(prefers-reduced-motion: reduce)').matches)
              e.currentTarget.classList.add('pulse');
            onNew();
          }}
        >
          <PlusCircle size={18} />
          Novo
          <span aria-hidden="true">
            {[0, 1, 2, 3, 4, 5, 6, 7].map((n) => (
              <i key={n} style={{ '--angle': n * 45 + 'deg', '--phase': -((n * 3) % 8) * 90 + 'ms' }} />
            ))}
          </span>
        </button>
      </div>
      {selection.bar}
      {!active && loadState === 'failed' ? (
        <div role="alert">
          Não foi possível carregar os atendimentos.{' '}
          <button className="dh-btn" onClick={retry}>
            Tentar novamente
          </button>
        </div>
      ) : !active && loadState === 'loading' ? (
        <SkeletonList label="Carregando atendimentos" variant="attendance" className="grid w-full gap-5 md:grid-cols-2 lg:grid-cols-3" />
      ) : active ? (
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex flex-wrap w-full items-center gap-3">
            <h2 className="font-bold">Resultados da pesquisa</h2>
            {opening && <LoadingIndicator label="Abrindo atendimento" />}
            {periods[filters.period]}
            <button className="dh-btn ml-auto" onClick={clear}>
              Encerrar pesquisa
            </button>
          </div>
          {message && <p role="alert">{message}</p>}
          {labels.map(([k, label, value]) => (
            <button
              key={k}
              className="dh-chip"
              aria-label={'Remover filtro ' + label}
              onClick={() => apply({ ...filters, [k]: defaults[k] })}
            >
              {label}: {value}
              <X size={15} />
            </button>
          ))}
          <button
            className="flex gap-2 items-center text-sm text-[var(--teal)] font-semibold px-2"
            onClick={() => apply(defaults)}
          >
            <Trash2 size={16} />
            Limpar filtros
          </button>
          <Results
            search={search}
            selection={selection}
            onOpen={detail}
            filters={filters}
            onSort={(sort) => apply({ ...filters, sort })}
          />
        </div>
      ) : (
        children(selection)
      )}
      {advanced && (
        <AdvancedFilters
          query={query}
          filters={filters}
          categories={[...new Set([...categories, ...(historical || [])])].sort((a, b) =>
            a.localeCompare(b, 'pt-BR'),
          )}
          categoryError={!historical}
          count={(f) => chips(f).length}
          onDismiss={() => setAdvanced(false)}
          onApply={(draft) => {
            apply(draft);
            setAdvanced(false);
          }}
        />
      )}
    </section>
  );
}
