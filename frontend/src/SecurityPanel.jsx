import HostMonitor from './features/system/HostMonitor';
import AutomationHealth from './automation/AutomationHealth';
import { SkeletonList, LoadingIndicator } from './shared/components/LoadingIndicator';
import { useEffect, useState } from 'react';
import {
  HardDrive,
  Container,
  DatabaseBackup,
  Monitor,
  ShieldCheck,
  Smartphone,
  Tablet,
  HelpCircle,
  Database,
  Server,
  Lock,
  Cloud,
  FileText,
  Info,
  Power,
  CalendarDays,
  LogIn,
  LogOut,
  KeyRound,
  Layers,
} from 'lucide-react';
import {
  FaChrome,
  FaFirefox,
  FaSafari,
  FaEdge,
  FaOpera,
  FaLinux,
  FaWindows,
  FaAndroid,
  FaApple,
} from 'react-icons/fa';
import { SiBrave, SiVivaldi, SiSamsung, SiGooglechrome } from 'react-icons/si';
import './security.css';
import { apiCall, setSession } from './lib/api';
import { readDraft } from './lib/attendanceDraftStorage';

const date = (value) => new Date(value).toLocaleString('pt-BR');
const button =
  'rounded-lg px-3 py-2 border border-slate-300 hover:bg-teal-50 dark:border-slate-600 dark:hover:bg-slate-800 disabled:opacity-50';
const labels = {
  login: 'Login',
  logout: 'Logout',
  revoke: 'Revogação de sessão',
  password: 'Alteração de senha',
  reset: 'Redefinição',
  'resource-import':'Importação de recursos',
  'resource-publish':'Publicação na biblioteca',
  'resource-withdraw':'Retirada da biblioteca',
  'admin-user': 'Administração de contas',
  'ai-settings': 'Configuração de IA',
  'global-settings': 'Configuração global',
  registration: 'Cadastro',
};

const states = {
  ok: 'Normal',
  warning: 'Atenção',
  critical: 'Crítico',
  unknown: 'Indisponível',
  unchecked: 'Não verificado',
  cacheUnavailable:'O Docker não conseguiu calcular o uso do cache de build. Confira o diagnóstico do Docker Desktop.',
  timeout:'A leitura do Docker excedeu o tempo disponível.',
  missing: 'Sem cópia',
  late: 'Atrasado',
  failed: 'Falha',
  invalid: 'Verificação falhou',
};
const browsers = {
  Chrome: FaChrome,
  Chromium: SiGooglechrome,
  Safari: FaSafari,
  Firefox: FaFirefox,
  Edge: FaEdge,
  Opera: FaOpera,
  Brave: SiBrave,
  Vivaldi: SiVivaldi,
  'Samsung Internet': SiSamsung,
};
const systems = {
  Windows: FaWindows,
  Linux: FaLinux,
  Android: FaAndroid,
  'Mac OS': FaApple,
  macOS: FaApple,
  iPad: FaApple,
  iPhone: FaApple,
  iOS: FaApple,
  ChromeOS: SiGooglechrome,
};
function Client({ s }) {
  const [browser, os] = (s.client || '').split(' / ');
  const Browser = Object.hasOwn(browsers, browser) ? browsers[browser] : HelpCircle;
  const OS = Object.hasOwn(systems, os) ? systems[os] : HelpCircle;
  const Device =
    os === 'iPad'
      ? Tablet
      : ['iPhone', 'Android', 'iOS'].includes(os)
        ? Smartphone
        : OS === HelpCircle
          ? HelpCircle
          : Monitor;
  return (
    <>
      <td>
        <span>
          <Device size={17} />
          {s.current
            ? 'Este dispositivo'
            : Device === Tablet
              ? 'Tablet'
              : Device === Smartphone
                ? 'Dispositivo móvel'
                : Device === Monitor
                  ? 'Computador'
                  : 'Dispositivo desconhecido'}
          {s.current && <b>Atual</b>}
        </span>
        <small>
          Última atividade aproximada · {s.lastActiveAt ? date(s.lastActiveAt) : 'Sem registro'}
        </small>
      </td>
      <td>
        <span>
          <Browser />
          {Browser === HelpCircle ? 'Navegador desconhecido' : browser} ·{' '}
          {OS === HelpCircle ? 'Sistema desconhecido' : os}
          <OS />
        </span>
      </td>
    </>
  );
}
const status = { ok: 'Operacional', warning: 'Atenção', error: 'Falha', unknown: 'Não verificado', stale:'Desatualizado' };
function Health({ title, icon, state, reason, time }) {
  const Icon = icon;
  const [show, set] = useState(false);
  return (
    <div onMouseLeave={() => set(false)}>
      <button
        aria-label={title + ' - ' + status[state]}
        aria-expanded={show}
        onMouseEnter={() => set(true)}
        onFocus={() => set(true)}
        onBlur={() => set(false)}
        onClick={() => set(true)}
        onKeyDown={(e) => {
          if (e.key === 'Escape') set(false);
        }}
      >
        <Icon size={19} />
        {title}
        <i className={state} />
        {state !== 'ok' && status[state]}
        <Info size={14} />
      </button>
      {show && (
        <div role="tooltip">
          <strong>
            {title} - {status[state]}
          </strong>
          <p>{reason}</p>
          <small>{time ? date(time) : 'Sem verificação recente'}</small>
        </div>
      )}
    </div>
  );
}
function Diagnostics({ report }) {
  const o = report?.operations,
    valid = o && !o.stale,
    time = report?.checked;
  const state = (k) =>
    !valid
      ? o?.stale?'stale':'unknown'
      : o[k] === 'ok'
        ? 'ok'
        : ['failed', 'invalid', 'critical','cacheUnavailable','timeout'].includes(o[k])
          ? 'error'
          : ['warning', 'late', 'missing'].includes(o[k])
            ? 'warning'
            : 'unknown';
  const why = (k) =>
    !o
      ? 'Relatório local ausente, inválido ou inacessível. Confira o monitor.'
      : (o.stale ? 'Relatório desatualizado. Último resultado - ' : 'Monitor local - ') + (states[o[k]] || states.unknown) + (o.success?.[k] ? ' Último sucesso em ' + date(o.success[k]) : '');
  const tls = location.protocol === 'https:';
  return (
    <>
      <h3>
        <Layers />
        Diagnóstico do sistema - DeskHub
      </h3>
      <div className="security-grid">
        <Health
          title="Backend"
          icon={Server}
          time={time}
          state={report?.backend ? 'ok' : 'unknown'}
          reason={time ? 'A API respondeu.' : 'Sem resposta verificável. Confira a conexão.'}
        />
        <Health
          title="PostgreSQL"
          icon={Database}
          time={time}
          state={report?.postgres ? 'ok' : time ? 'error' : 'unknown'}
          reason={
            report?.postgres
              ? 'Consulta concluída.'
              : time
                ? 'Falha na consulta de teste.'
                : 'Consulta não verificada.'
          }
        />
        <Health
          title="NF-e"
          icon={FileText}
          time={time}
          state={report?.nfe ? 'ok' : report?.nfeStatus === 'failed' ? 'error' : 'unknown'}
          reason={
            {
              ok: 'Serviço respondeu.',
              timeout: 'Tempo limite excedido. Tente novamente.',
              failed: 'Resposta HTTP de falha.',
            }[report?.nfeStatus] || 'Sem confirmação do serviço.'
          }
        />
        <Health
          title="HTTPS"
          icon={Lock}
          state={tls ? state('tls') : 'warning'}
          reason={(tls ? 'Nesta conexão, HTTPS. ' : 'Nesta conexão, HTTP. ') + why('tls')}
          time={o?.checked}
        />
        <Health
          title="Backups"
          icon={Cloud}
          state={state('backup')}
          reason={why('backup')}
          time={o?.checked}
        />
      </div>
      <div className="security-grid mt-3">
        {['storage', 'docker', 'latest', 'restored'].map((key, i) => {
          const title = [
            'Disco do host',
            'Uso do Docker',
            'Última cópia íntegra',
            'Teste de restauração',
          ][i];
          const label = i < 2 ? why(key) : o?.[key] ? date(o[key]) : 'Sem registro';
          const details =
            key === 'storage'
              ? o?.disks
                  ?.map(
                    (x) =>
                      x.scope +
                      ' - ' +
                      x.free +
                      ' GiB livres de ' +
                      x.total +
                      ' GiB (' +
                      x.used +
                      '% usados)',
                  )
                  .join(' - ')
              : key === 'docker'
                ? o?.usage?.join(' - ')
                : null;
          return (
            <div key={key}>
              <Health
                icon={[HardDrive, Container, ShieldCheck, DatabaseBackup][i]}
                title={title}
                time={o?.checked}
                state={
                  i < 2
                    ? state(key)
                    : !valid || !o[key]
                      ? 'unknown'
                      : key === 'latest'
                        ? state('backup')
                        : 'ok'
                }
                reason={[label, details, o?.stale ? 'Atualize o relatório.' : '']
                  .filter(Boolean)
                  .join(' - ')}
              />
              <small>{details || label}</small>
            </div>
          );
        })}
      </div>
      <div className="security-report">
        <span><CalendarDays size={14} />{o?.checked ? 'Relatório de infraestrutura de ' + date(o.checked) : 'Relatório de infraestrutura indisponível'}</span>
        {o?.stale && <span>Relatório desatualizado há mais de 26 horas.</span>}
      </div>
      <AutomationHealth />
    </>
  );
}
export default function SecurityPanel({ admin, userId }) {
  const [failures, setFailures] = useState(false);
  const [draftDate] = useState(() => readDraft(userId)?.updatedAt);
  const [oldDraft] = useState(() => Date.now() - Date.parse(draftDate) > 7 * 86400000);
  const [selected, choose] = useState([]);
  const [loaded, ready] = useState(false);
  const [sessions, setSessions] = useState([]);
  const [report, setReport] = useState(null);
  const [error, setError] = useState('');
  const [revision, refresh] = useState(0);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    async function load(path, apply) {
      try {
        const res = await apiCall('/api/security/' + path, { signal });
        if (!res.ok) throw Error();
        const data = await res.json();
        if (!signal.aborted) apply(data);
      } catch {
        if (!signal.aborted) {
          setError('Não foi possível atualizar todos os dados.');
          if (path === 'diagnostics') setReport({});
          else ready(true);
        }
      }
    }
    load('sessions', (data) => {
      setSessions(data);
      ready(true);
      choose((ids) => ids.filter((id) => data.some((s) => s.id === id)));
    });
    if (admin) load('diagnostics', setReport);
    return () => controller.abort();
  }, [admin, revision]);

  const count = selected.length;
  async function revoke() {
    const current = sessions.some((s) => s.current && selected.includes(s.id));
    if (
      !count ||
      busy ||
      !confirm(
        'Encerrar ' +
          count +
          ' sessão(ões)?' +
          (current ? ' Você será desconectado deste dispositivo.' : ''),
      )
    )
      return;
    setBusy(true);
    setError('');
    try {
      const res = await apiCall('/api/security/sessions/revoke', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ids: selected }),
      });
      if (!res.ok) throw Error();
      if (current) {
        setSession('', true);
        window.dispatchEvent(
          new CustomEvent('auth:token-expired', { detail: { message: 'Sessão encerrada.' } }),
        );
      } else {
        choose([]);
        refresh((n) => n + 1);
      }
    } catch {
      setError('Não foi possível confirmar o encerramento. Atualize e tente novamente.');
    } finally {
      setBusy(false);
    }
  }
  const [page, go] = useState(1);
  const [result, receive] = useState(null);
  const key = [page, failures, revision, userId].join(':');
  const data = result?.key === key ? result.data : undefined;
  const events = data?.events;
  useEffect(() => {
    if (!admin) return;
    const controller = new AbortController();
    const { signal } = controller;
    async function loadEvents() {
      try {
        const res = await apiCall('/api/security/events?page=' + page + '&failures=' + failures, {
          signal,
        });
        if (!res.ok) throw Error();
        const payload = await res.json();
        if (!signal.aborted) receive({ key, data: payload });
      } catch {
        if (!signal.aborted) receive({ key, data: null });
      }
    }
    loadEvents();
    return () => controller.abort();
  }, [admin, key, page, failures]);
  return (
    <section className="dh-security">
      <header className="dh-studio-heading">
        <ShieldCheck />
        <div>
          <h2>Segurança e infraestrutura</h2>
          <p>Monitore sessões, serviços e eventos recentes.</p>
        </div>
        <button
          className={button + ' ml-auto'}
          disabled={busy}
          onClick={() => {
            setError('');
            ready(false);
            if (data) go(data.page);
            refresh((n) => n + 1);
          }}
        >
          {!loaded && <LoadingIndicator label="Atualizando sessões" />} Atualizar informações
        </button>
      </header>
      {oldDraft && (
        <p role="status">
          Você tem um rascunho local com mais de sete dias. Revise-o em Atendimentos antes de limpar os
          dados do navegador.
        </p>
      )}
      {error && <p role="alert">{error}</p>}
      <article>
        <h3>
          <Monitor />
          Sessões ativas
        </h3>
        <p>Dispositivo, navegador e sistema são estimativas.</p>
        <div className="overflow-auto">
          <table>
            <thead>
              <tr>
                <th>
                  <input
                    type="checkbox"
                    aria-label="Selecionar sessões visíveis"
                    disabled={!loaded || busy || !sessions.length}
                    ref={(el) => {
                      if (el) el.indeterminate = count > 0 && count < sessions.length;
                    }}
                    checked={count > 0 && count === sessions.length}
                    onChange={(e) => choose(e.target.checked ? sessions.map((s) => s.id) : [])}
                  />
                </th>
                <th>Dispositivo</th>
                <th>Navegador / Sistema</th>
                <th>Início</th>
                <th>Expiração</th>
              </tr>
            </thead>
            <tbody>
              {sessions.map((s) => (
                <tr key={s.id} data-selected={selected.includes(s.id)}>
                  <td>
                    <input
                      type="checkbox"
                      disabled={busy || !loaded}
                      checked={selected.includes(s.id)}
                      aria-label={
                        'Selecionar ' + (s.current ? 'sessão atual' : 'sessão de ' + date(s.createdAt))
                      }
                      onChange={(e) =>
                        choose(
                          e.target.checked ? [...selected, s.id] : selected.filter((id) => id !== s.id),
                        )
                      }
                    />
                  </td>
                  <Client s={s} />
                  <td>{date(s.createdAt)}</td>
                  <td>{date(s.expiresAt)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {!loaded && !sessions.length
          ? <SkeletonList label="Carregando sessões" variant="row" />
          : !sessions.length && !error
            ? 'Nenhuma sessão disponível.'
            : count > 0 && (
                <button
                  className={button + ' mt-3 flex items-center gap-2'}
                  disabled={busy}
                  onClick={revoke}
                >
                  {busy ? <LoadingIndicator tone="inherit" label="Encerrando sessões" /> : <Power size={17} />}
                  Encerrar sessão ({count})
                </button>
              )}
      </article>
      {admin &&
        (report ? (
          <>
            <article>
              <Diagnostics report={report} />
            </article><article>
              <HostMonitor />
            </article>
            <article>
              <h3>
                <CalendarDays />
                Eventos recentes
              </h3>
              <label>
                Últimos 30 dias ·{' '}
                <input
                  type="checkbox"
                  checked={failures}
                  onChange={(e) => {
                    setFailures(e.target.checked);
                    go(1);
                  }}
                />{' '}
                Somente falhas
              </label>
              <div className="overflow-auto">
                <table>
                  <thead>
                    <tr>
                      <th>Data/Hora</th>
                      <th>Evento</th>
                      <th>Resultado</th>
                      <th>Usuário</th>
                      <th>Detalhes</th>
                    </tr>
                  </thead>
                  <tbody>
                    {events?.map((e) => {
                      const Icon =
                        e.kind === 'login'
                          ? LogIn
                          : e.kind === 'logout'
                            ? LogOut
                            : e.kind === 'password'
                              ? KeyRound
                              : ShieldCheck;
                      return (
                        <tr key={e.id}>
                          <td>{date(e.createdAt)}</td>
                          <td>
                            <span>
                              <Icon size={16} />
                              {labels[e.kind] || 'Evento de segurança'}
                            </span>
                          </td>
                          <td>
                            <b className={e.success ? '' : 'failed'}>
                              {e.success ? 'Sucesso' : 'Falha'}
                            </b>
                          </td>
                          <td>{e.actorName || 'Não identificado'}</td>
                          <td>
                            <details>
                              <summary>Ver detalhes</summary>
                              <small>ID do usuário · {e.actor || 'Não registrado'}</small>
                            </details>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
              {data === undefined ? (
                <SkeletonList label="Carregando eventos" variant="row" count={5} />
              ) : !events ? (
                'Eventos indisponíveis.'
              ) : !events.length ? (
                'Nenhum evento para exibir.'
              ) : (
                <Pagination data={data} go={go} />
              )}
            </article>
          </>
        ) : (
          <SkeletonList label="Carregando diagnóstico" variant="stat" className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5" count={5} />
        ))}
    </section>
  );
}

function Pagination({ data, go }) {
  const { page, pages, total, pageSize, hasNext, hasPrevious } = data;
  const start = Math.max(1, Math.min(page - 2, pages - 4)),
    end = Math.min(start + 4, pages);
  return (
    <nav aria-label="Páginas de eventos" className="flex flex-wrap gap-1 items-center mt-3 text-xs">
      <span className="mr-auto">
        {(page - 1) * pageSize + 1}–{Math.min(page * pageSize, total)} de {total} eventos
      </span>
      <button className={button} disabled={!hasPrevious} onClick={() => go(1)}>
        Primeira
      </button>
      <button className={button} disabled={!hasPrevious} onClick={() => go(page - 1)}>
        Anterior
      </button>
      {start > 1 && '…'}
      {Array.from({ length: end - start + 1 }, (_, i) => i + start).map((n) => (
        <button
          key={n}
          className={button + (n === page ? ' bg-teal-700 text-white hover:text-teal-800' : '')}
          aria-current={page === n ? 'page' : undefined}
          onClick={() => go(n)}
        >
          {n}
        </button>
      ))}
      {end < pages && '…'}
      <button className={button} disabled={!hasNext} onClick={() => go(page + 1)}>
        Próxima
      </button>
      <button className={button} disabled={!hasNext} onClick={() => go(pages)}>
        Última
      </button>
    </nav>
  );
}
