import { AnchoredPopover } from '../../shared/components/AnchoredPopover';
import { useState, useMemo, useLayoutEffect, useRef, useEffect } from 'react';
import {
  PhoneCall,
  Ticket,
  Pin,
  Lock,
  Plus,
  X,
  ChevronDown,
  ChevronUp,
  Minus,
  Layers,
  CircleCheck,
  WifiOff,
  CircleAlert,
  TriangleAlert,
  Clock,
  Search,
} from 'lucide-react';
import { LoadingIndicator } from '../../shared/components/LoadingIndicator';
import { useAttendanceSearch } from './search/useAttendanceSearch';
import './workspace.css';

const openingDate = new Intl.DateTimeFormat('pt-BR', {
  timeZone: 'America/Sao_Paulo',
  dateStyle: 'short',
  timeStyle: 'medium',
});
function title(t, i) {
  const company = (i?.companyName ?? t.row?.companyName ?? t.companyName)?.trim();
  const daily = i?.dailyNumber ?? t.row?.dailyNumber ?? t.dailyNumber;
  return (
    (i?.name ?? t.row?.clientName ?? t.clientName)?.trim() ||
    (company && !/^(?:-|raz[ãa]o social indispon[ií]vel)$/i.test(company) && company) ||
    (daily ? 'Atendimento #' + daily : t.type === 'ticket' ? 'Novo ticket' : 'Nova ligação')
  );
}
function tabTip(t, i) {
  const opened = i?.openedAt ?? t.row?.openedAt;
  return [
    title(t, i),
    opened && openingDate.format(new Date(opened)),
    i?.description,
    i?.error || i?.state,
  ]
    .filter(Boolean)
    .join(' — ');
}
function Status({ i }) {
  if (i?.locked) return <Lock aria-label="Finalizado" size={14} />;
  if (i?.error) {
    const Icon = /conflito|alterado/i.test(i.error)
      ? TriangleAlert
      : !navigator.onLine || /fetch|network/i.test(i.error)
        ? WifiOff
        : CircleAlert;
    return <Icon aria-label={i.error} size={15} className="text-red-500" />;
  }
  if (i?.state === 'Salvo')
    return <CircleCheck size={14} className="text-teal-600" aria-label="Salvo" />;
  if (i?.state?.startsWith('Salvando')) return <LoadingIndicator size="xs" label="Salvando" />;
  return <Clock size={13} className="text-amber-500" aria-label="Pendente" />;
}
function Picker({ w, all }) {
  const [type, filter] = useState(''),
    [query, search] = useState(''),
    [error, fail] = useState(''),
    [busy, wait] = useState(false);
  const request = useMemo(
    () => ({
      query,
      delay: !!query,
      filters: { type, status: all ? '' : 'in_progress', period: 'all', sort: 'recent' },
    }),
    [query, all, type],
  );
  const result = useAttendanceSearch(request, true, 0);
  const ctl = useRef(null);
  useEffect(() => () => ctl.current?.abort(), []);
  async function pick(id) {
    if (w.tabs.some((t) => t.id === id)) return w.choose(id);
    wait(true);
    fail('');
    const request = (ctl.current = new AbortController());
    try {
      const row = await w.detail(id, request.signal);
      if (!request.signal.aborted) w.open(row);
    } catch {
      if (!request.signal.aborted) fail('Falha ao abrir. Tente novamente.');
    } finally {
      wait(false);
    }
  }
  return (
    <div className="ws-picker">
      <strong>
        {all ? 'Pesquisar atendimentos' : 'Em progresso'}{' '}
        {result.total != null ? ' (' + result.total + ')' : ''}
      </strong>
      <input
        className="dh-input w-full rounded-lg border px-3 py-2 bg-transparent"
        autoFocus
        value={query}
        maxLength={300}
        onChange={(e) => search(e.target.value)}
        aria-label="Buscar atendimento"
        placeholder="Buscar por nome, descrição ou ticket…"
      />
      <div className="flex">
        {[
          ['', 'Todos'],
          ['phone', 'Ligações'],
          ['ticket', 'Tickets'],
        ].map(([k, v]) => (
          <button key={k} aria-pressed={type === k} onClick={() => filter(k)}>
            {v}
          </button>
        ))}
      </div>
      {result.items.map((r) => (
        <button disabled={busy} key={r.id} onClick={() => pick(r.id)}>
          {r.type === 'phone' ? <PhoneCall /> : <Ticket />}
          <span className="min-w-0">
            <b>{title(r, w.info[r.id])}</b> {r.ticket !== '#' && r.ticket}{' '}
            {w.tabs.some((t) => t.id === r.id) && ' · Aberto'}
            <small className="block truncate">{r.descricao}</small>
            <small>
              {openingDate.format(new Date(r.openedAt))}{' '}
              {r.status === 'finalized' && ' · Finalizado'}
            </small>
          </span>
        </button>
      ))}
      {busy || result.loading ? (
        <LoadingIndicator size="sm" label="Buscando" />
      ) : result.error ? (
        <button onClick={result.retry}>{result.error} Tentar novamente</button>
      ) : result.nextCursor ? (
        <button onClick={result.more}>Ver mais</button>
      ) : (
        !result.items.length && <span>Nenhum atendimento encontrado.</span>
      )}
      {error && <span role="alert">{error}</span>}
    </div>
  );
}
function TabActions({ w, current }) {
  const { tabs, info, show } = w;
  const menu = current.id;
  return (
    <>
      <button onClick={() => w.pin(menu)}>{current.pin ? 'Desafixar' : 'Fixar'} aba</button>
      {[
        ['Fechar aba', (t) => t === current],
        ['Fechar outras abas', (t) => t !== current],
        ['Fechar finalizadas', (t) => info[t.id]?.locked],
        ['Fechar todas as abas', () => true],
      ].map(([name, accept]) => (
        <button
          key={name}
          onClick={() => {
            show(null);
            w.close(tabs.filter(accept).map((t) => t.id));
          }}
        >
          {name}
        </button>
      ))}
    </>
  );
}
function TabOptions({ w, tab }) {
  const anchor = useRef(null);
  const [open, setOpen] = useState(false);
  return (
    <>
      <button
        ref={anchor}
        aria-label="Opções da aba"
        aria-expanded={open}
        onClick={() => setOpen(!open)}
      >
        <ChevronDown />
      </button>
      {open && (
        <AnchoredPopover className="ws-menu" anchor={anchor} focus onDismiss={() => setOpen(false)}>
          <TabActions w={w} current={tab} />
        </AnchoredPopover>
      )}
    </>
  );
}
export function TabBar({ w, children, onMinimize }) {
  const { tabs, active, menu, show, info } = w;
  const root = useRef(null);
  const current = tabs.find((t) => t.id === menu);
  const anchor = useRef(null);
  function toggle(id, target) {
    anchor.current = target;
    show(menu === id ? null : id);
  }
  useLayoutEffect(() => {
    root.current
      .querySelector('[aria-selected=true]')
      ?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }, [active, tabs]);

  function keys(e) {
    if (e.key === 'Escape') {
      show(null);
      root.current.querySelector('[aria-selected=true]')?.focus();
      return;
    }
    if (e.target.role !== 'tab') return;
    const index = tabs.findIndex((t) => t.id === active);
    const next = { ArrowLeft: index - 1, ArrowRight: index + 1, Home: 0, End: tabs.length - 1 }[
      e.key
    ];
    if (next != null) {
      e.preventDefault();
      w.choose(tabs[(next + tabs.length) % tabs.length].id);
      requestAnimationFrame(() => document.querySelector('.ws-bar [aria-selected=true]')?.focus());
    }
    if (e.key === 'Delete') w.close([active]);
    if (e.key === 'ContextMenu' || (e.shiftKey && e.key === 'F10')) {
      e.preventDefault();
      anchor.current = e.target;
      show(active);
    }
  }
  return (
    <div ref={root} className="ws-bar" onKeyDown={keys}>
      <div className="ws-primary">
        <div className="ws-tabs" role="tablist" aria-label="Atendimentos abertos">
          {tabs.map((t) => {
            const i = info[t.id],
              name = title(t, i);
            return (
              <div
                className="ws-tab"
                key={t.id}
                data-active={t.id === active}
                draggable
                onDragStart={(e) => e.dataTransfer.setData('application/x-deskhub-tab', t.id)}
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => {
                  e.preventDefault();
                  w.move(e.dataTransfer.getData('application/x-deskhub-tab'), t.id);
                }}
                onContextMenu={(e) => {
                  e.preventDefault();
                  const target = e.currentTarget.querySelector('[role=tab]');
                  const point = new DOMRect(e.clientX, e.clientY, 0, 0);
                  anchor.current =
                    e.button === 2
                      ? { contextElement: target, getBoundingClientRect: () => point }
                      : target;
                  show(t.id);
                }}
              >
                <button
                  role="tab"
                  tabIndex={t.id === active ? 0 : -1}
                  aria-selected={t.id === active}
                  title={tabTip(t, i)}
                  onClick={() => w.choose(t.id)}
                >
                  {t.pin ? <Pin /> : t.type === 'ticket' ? <Ticket /> : <PhoneCall />}
                  <span className="min-w-0">
                    <span className="block truncate">{name}</span>
                    {i?.name?.trim() && i.description && (
                      <small className="block truncate font-normal">{i.description}</small>
                    )}
                  </span>
                  <Status i={i} />
                </button>
                <button aria-label={'Fechar aba ' + name} onClick={() => w.close([t.id])}>
                  <X size={15} />
                </button>
              </div>
            );
          })}
        </div>
        <button
          className="ws-new"
          aria-label="Novo atendimento"
          aria-expanded={menu === 'new'}
          onClick={(e) => toggle('new', e.currentTarget)}
        >
          <Plus />
          <span className="hidden md:inline">Novo atendimento</span>
        </button>
        <button
          title="Todas as abas"
          aria-label="Todas as abas"
          aria-expanded={menu === 'list'}
          onClick={(e) => toggle('list', e.currentTarget)}
        >
          <ChevronDown />
        </button>
      </div>
      <div className="ws-actions">
        <div className="ws-save">{children}</div>
        <button
          className="ws-minimize"
          title="Minimizar"
          aria-label="Minimizar atendimentos"
          onClick={() => {
            show(null);
            onMinimize();
          }}
        >
          <Minus />
        </button>
      </div>
      {menu && (
        <AnchoredPopover
          key={menu}
          className="ws-menu"
          anchor={anchor}
          focus
          onDismiss={() => show(null)}
        >
          {menu === 'new' ? (
            <>
              <button onClick={() => w.open(null, 'phone')}>
                <PhoneCall />
                Nova ligação
              </button>
              <button onClick={() => w.open(null, 'ticket')}>
                <Ticket />
                Novo ticket
              </button>
              <button onClick={() => show('open')}>
                <Layers />
                Abrir atendimento existente
              </button>
              <button onClick={() => show('search')}>
                <Search />
                Pesquisar atendimentos
              </button>
            </>
          ) : menu === 'list' ? (
            tabs.map((t) => (
              <div key={t.id} className="flex">
                <button
                  className="flex-1 truncate"
                  title={tabTip(t, info[t.id])}
                  onClick={() => w.choose(t.id)}
                >
                  {title(t, info[t.id])}
                </button>
                <TabOptions w={w} tab={t} />
              </div>
            ))
          ) : current ? (
            <TabActions w={w} current={current} />
          ) : (
            <Picker w={w} all={menu === 'search'} />
          )}
        </AnchoredPopover>
      )}
    </div>
  );
}
export function Dock({ w }) {
  return (
    <button className="ws-dock" onClick={() => w.choose(w.active)}>
      <Layers size={17} />
      Atendimentos ({w.tabs.length})
      {Object.values(w.info).some((i) => i.error) && <CircleAlert size={15} />}
      <ChevronUp size={17} />
    </button>
  );
}
