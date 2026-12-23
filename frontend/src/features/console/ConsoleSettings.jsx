import { useState, useEffect } from 'react';
import {
  BookOpen,
  LibraryBig,
  Cloud,
  Settings2,
  RefreshCw,
  Timer,
  SquareTerminal,
  SlidersHorizontal,
  CloudOff,
} from 'lucide-react';
import PanelDialog from '../../shared/components/PanelDialog';
import { InlineAlert } from '../../FormFeedback';
import { LoadingIndicator } from '../../shared/components/LoadingIndicator';
import { Card, Field, Load, Pages, Toggle, SaveBar } from '../system/Widgets';
import { json, useData, useGuard } from '../system/api';
import { notify } from './events';

const choices = (nums, unit) =>
  Object.fromEntries(nums.map((n) => [n, n + ' ' + unit + (n > 1 ? 's' : '')]));
const translations = { blivre: 'Bíblia Livre · TR 2018', bpm: 'Bíblia Portuguesa Mundial' };
const sources = { none: 'Nenhum', bible: 'Bible API', midvash: 'Midvash' };
const scopes = {
  all: 'Todos os livros',
  single: 'Livro específico',
  ot: 'Antigo Testamento',
  nt: 'Novo Testamento',
  gospels: 'Evangelhos',
  psalms: 'Salmos',
  proverbs: 'Provérbios',
  selected: 'Salmos, Provérbios e Evangelhos',
};
const results = {
  added: 'Versículo adicionado.',
  duplicate: 'Nenhum conteúdo novo. A referência já existe.',
  failed: 'Consulta indisponível.',
  limited: 'Limite atingido.',
  budget: 'Limite diário atingido.',
  wait: 'Aguarde o intervalo entre consultas.',
  off: 'Configure um provedor.',
  busy: 'Aquisição em andamento.',
  incompatible: 'Tradução incompatível.',
  license: 'Armazenamento não autorizado.',
  divergent: 'Texto divergente. Original preservado.',
  suspended: 'Provedor temporariamente suspenso.',
  changed: 'Configuração alterada. Reabra esta aba.',
};
const date = (value) => (value ? new Date(value).toLocaleString('pt-BR') : '—');

export default function ConsoleSettings(props) {
  const source = useData('console');
  return (
    <Load source={source}>
      {(data) => <Editor {...props} data={data} replace={source.replace} />}
    </Load>
  );
}

function Editor({ user, admin, onGuard, showToast, data, replace }) {
  const [personal, setPersonal] = useState(data.preferences),
    [config, setConfig] = useState(data.config);
  const [busy, wait] = useState(''),
    [error, fail] = useState(''),
    [modal, open] = useState('');
  const personalDirty = JSON.stringify(personal) !== JSON.stringify(data.preferences);
  const globalDirty = JSON.stringify(config) !== JSON.stringify(data.config);
  const dirty = personalDirty || globalDirty;
  useGuard(onGuard, dirty, !!busy);
  const change = (key) => (v) => setPersonal({ ...personal, [key]: v });
  const update = (patch) => setConfig({ ...config, ...patch });
  async function run(action) {
    if (busy) return;
    wait(action);
    fail('');
    try {
      if (action === 'save') {
        const result = await json('console', 'PUT', {
          ...(personalDirty && { preferences: personal }),
          ...(globalDirty && { config, revision: data.revision }),
        });
        replace(result);
        setPersonal(result.preferences);
        setConfig(result.config);
        showToast('Configurações salvas.');
      } else {
        const response = await json('console/acquire', 'POST');
        replace(response.summary);
        setPersonal(response.summary.preferences);
        setConfig(response.summary.config);
        const message = results[response.result] || 'Consulta indisponível.';
        if (['added', 'duplicate'].includes(response.result)) showToast(message);
        else fail(message);
      }
      notify(user.id);
    } catch (e) {
      fail(e.message);
    } finally {
      wait('');
    }
  }
  useEffect(() => {
    const controller = new AbortController();
    function refresh() {
      json('console', 'GET', null, controller.signal)
        .then((current) => {
          if (!controller.signal.aborted)
            replace({ ...data, counts: current.counts, diagnostic: current.diagnostic });
        })
        .catch(() => {});
    }
    window.addEventListener('deskhub:shown', refresh);
    return () => {
      controller.abort();
      window.removeEventListener('deskhub:shown', refresh);
    };
  }, [data, replace]);
  const { total, seen, newCount } = data.counts;
  const allowed =
    config?.translation === 'bpm' && !data.books?.[config.scope]
      ? sources
      : { none: 'Nenhum', bible: 'Bible API' };
  return (
    <div className="sys-stack">
      <fieldset className="sys-columns" disabled={!!busy}>
        <div className="sys-stack">
          <Card icon={SquareTerminal} title="Conteúdo de exibição">
            <Toggle
              label="Habilitar conteúdo adicional"
              value={personal.enabled}
              on={change('enabled')}
            />
            <Field
              label="Tipo de conteúdo"
              options={{ system: 'Padrão do sistema', bible: 'Versículos bíblicos' }}
              value={personal.kind}
              on={change('kind')}
            />
            <p>Esta escolha acompanha sua conta em todos os dispositivos.</p>
          </Card>
          <Card icon={Timer} title="Comportamento">
            <div className="sys-grid">
              <Field
                label="Intervalo de alternância"
                options={choices([1, 3, 5, 10, 15, 30, 60], 'minuto')}
                value={personal.minutes}
                on={(v) => change('minutes')(Number(v))}
              />
              <Field
                label="Intervalo mínimo de repetição"
                options={choices([1, 7, 14, 30, 60, 90], 'dia')}
                value={personal.days}
                on={(v) => change('days')(Number(v))}
              />
            </div>
            <Toggle label="Priorizar avisos operacionais" value disabled />
            <small>Os avisos têm prioridade obrigatória.</small>
            <Toggle
              label="Exibir referência abreviada"
              value={personal.abbreviated}
              on={change('abbreviated')}
            />
          </Card>
        </div>
        <div className="sys-stack">
          <Card icon={BookOpen} title="Acervo bíblico">
            <div className="sys-stats">
              {[
                [total, 'Armazenados'],
                [seen, 'Já exibidos'],
                [newCount, 'Ainda inéditos'],
              ].map(([n, label]) => (
                <div key={label}>
                  <strong>{n}</strong>
                  {label}
                </div>
              ))}
            </div>
            <p>
              {total ? data.translation.name + ' ·' : 'O acervo está vazio para a seleção atual.'}{' '}
              Histórico individual.
            </p>
            <div className="sys-row">
              {admin && (
                <button
                  className="dh-btn"
                  disabled={dirty || config.primary === 'none'}
                  onClick={() => run('acquire')}
                >
                  {busy === 'acquire' ? (
                    <LoadingIndicator label="Consultando" />
                  ) : (
                    <RefreshCw size={16} />
                  )}
                  Atualizar acervo
                </button>
              )}
              <button className="dh-btn" onClick={() => open('collection')}>
                <LibraryBig size={16} />
                {admin ? 'Gerenciar acervo' : 'Consultar acervo'}
              </button>
            </div>
          </Card>
          {admin ? (
            <Card icon={Cloud} title="Aquisição externa">
              <div className="sys-grid">
                <Field
                  label="Provedor principal"
                  options={allowed}
                  value={config.primary}
                  on={(primary) =>
                    update({
                      primary,
                      secondary: 'none',
                      automatic: primary !== 'none' && config.automatic,
                    })
                  }
                />
                <Field
                  label="Provedor secundário"
                  options={Object.fromEntries(
                    Object.entries(allowed).filter(
                      ([id]) => id === 'none' || id !== config.primary,
                    ),
                  )}
                  value={config.secondary}
                  disabled={
                    config.primary === 'none' ||
                    config.attempts === 1 ||
                    config.translation === 'blivre' || !!data.books[config.scope]
                  }
                  on={(secondary) => update({ secondary })}
                />
              </div>
              <ProviderStatus {...{ config, data, busy }} />
              <Toggle
                label="Aquisição automática"
                value={config.automatic}
                disabled={config.primary === 'none'}
                on={(automatic) => update({ automatic })}
              />
              <button className="dh-btn self-start" onClick={() => open('advanced')}>
                <Settings2 size={16} />
                Parâmetros avançados
              </button>
            </Card>
          ) : (
            <Card icon={Cloud} title="Aquisição externa">
              <p>Os administradores gerenciam as fontes e os limites da instalação.</p>
            </Card>
          )}
        </div>
      </fieldset>
      <SaveBar {...{ busy, dirty, error }} onSave={() => run('save')} />
      {modal === 'advanced' && admin && (
        <Advanced
          config={config}
          books={data.books}
          diagnostic={data.diagnostic}
          close={() => open('')}
          apply={(next) => {
            setConfig(next);
            open('');
          }}
        />
      )}
      {modal === 'collection' && (
        <Collection
          admin={admin}
          close={() => open('')}
          updated={(v) => {
            replace(v);
            notify(user.id);
          }}
        />
      )}
    </div>
  );
}

function ProviderStatus({ data, config, busy }) {
  return (
    <div className="sys-row">
      {[config.primary, config.secondary].map((id, i) => {
        if (i && id === 'none') return null;
        const state = data.diagnostic.stats[id];
        const success = ['added', 'duplicate'].includes(state?.result);
        const label =
          id === 'none'
            ? 'Não configurado'
            : busy === 'acquire' || data.diagnostic.busy
              ? 'Consultando'
              : data.diagnostic.calls >= config.daily
                ? 'Limite atingido'
                : !state
                  ? 'Não verificado'
                  : state.suspended
                    ? 'Temporariamente suspenso'
                    : success
                      ? 'Disponível'
                      : results[state.result] || 'Indisponível';
        const Icon = label === 'Disponível' ? Cloud : CloudOff;
        return (
          <span key={id} className="sys-chip" data-ok={label === 'Disponível'}>
            <Icon size={14} />
            {sources[id]} · {label}
            {state && ' · ' + date(state.at)}
          </span>
        );
      })}
    </div>
  );
}

function Advanced({ config, books, diagnostic, apply, close }) {
  const [c, set] = useState(config);
  const single = c.scope === 'single' || !!books[c.scope];
  const edit = (key) => (value) => set({ ...c, [key]: value });
  return (
    <PanelDialog
      wide
      icon={SlidersHorizontal}
      title="Parâmetros avançados"
      description="Estas alterações afetam toda a instalação. Salve na aba Console inferior para confirmar."
      onDismiss={close}
    >
      {(dismiss) => (
        <div className="sys sys-stack">
          <div className="sys-grid">
            <Field
              label="Tradução"
              options={translations}
              value={c.translation}
              on={(translation) => set({ ...c, translation, primary: 'bible', secondary: 'none' })}
            />
            <Field
              label="Livros elegíveis"
              options={scopes}
              value={single ? 'single' : c.scope}
              on={(scope) => set({
                ...c,
                scope,
                ...(scope === 'single' && c.primary !== 'none' && { primary: 'bible', secondary: 'none' }),
              })}
            />
            {single && (
              <Field
                label="Livro da Bíblia"
                options={{ single: 'Selecione um livro', ...books }}
                value={c.scope}
                on={edit('scope')}
              />
            )}
            <Field
              label="Consultas por dia"
              options={choices([1, 5, 10, 25, 50, 100], 'consulta')}
              value={c.daily}
              on={(v) => edit('daily')(+v)}
            />
            <Field
              label="Tempo máximo por consulta"
              options={choices([1, 2, 3, 4, 5], 'segundo')}
              value={c.timeout}
              on={(v) => edit('timeout')(+v)}
            />
            <Field
              label="Intervalo mínimo"
              options={choices([5, 10, 30, 60, 300], 'segundo')}
              value={c.gap}
              on={(v) => edit('gap')(+v)}
            />
            <Field
              label="Tentativas por ciclo"
              options={{ 1: 'Somente principal', 2: 'Até duas' }}
              value={c.attempts}
              on={(v) => set({ ...c, attempts: +v, secondary: +v === 1 ? 'none' : c.secondary })}
            />
          </div>
          <Toggle
            label="Expandir sob demanda quando restarem até dois inéditos"
            value={c.expand}
            on={edit('expand')}
          />
          <p>
            A expansão requer aquisição automática. A Bíblia Livre usa apenas Bible API. Midvash
            está habilitado somente para BPM em grupos de livros. Livro específico usa apenas Bible API. O ciclo termina em até 12 segundos.
          </p>
          <h3>Diagnóstico</h3>
          <p>
            {diagnostic.calls} consultas hoje (UTC) · {diagnostic.localHits} seleções locais (
            {diagnostic.ratio}%) · {diagnostic.misses} sem conteúdo elegível
          </p>
          {Object.entries(diagnostic.stats).map(([id, s]) => (
            <p key={id}>
              {sources[id]} · {s.calls} consultas · {s.added} aquisições · {s.duplicates} duplicadas
              · {s.errors} falhas · média {s.average} ms · p95 {s.p95} ms · última aquisição{' '}
              {date(s.lastSuccess)}
              {s.suspended && ' · suspenso até ' + date(s.until)}
            </p>
          ))}
          <div className="sys-row justify-end">
            <button className="dh-btn" onClick={dismiss}>
              Cancelar
            </button>
            <button
              className="dh-btn dh-primary"
              disabled={c.scope === 'single'}
              onClick={() => apply(c)}
            >
              Aplicar parâmetros
            </button>
          </div>
        </div>
      )}
    </PanelDialog>
  );
}

function Collection({ admin, close, updated }) {
  const [query, set] = useState({ q: '', page: 1, translation: 'all', book: 'all' }),
    [text, search] = useState('');
  const source = useData('console/collection?' + new URLSearchParams(query));
  const [busy, wait] = useState(false),
    [error, fail] = useState('');
  function filter(patch) {
    set({ ...query, page: 1, ...patch });
  }
  async function toggle(item) {
    wait(true);
    fail('');
    try {
      updated(await json('console/collection/' + item.id, 'PUT', { enabled: !item.enabled }));
      source.reload();
    } catch (e) {
      fail(e.message);
    } finally {
      wait(false);
    }
  }
  return (
    <PanelDialog
      wide
      icon={LibraryBig}
      title={admin ? 'Gerenciar acervo' : 'Consultar acervo'}
      busy={busy}
      description="Todas as referências da instalação e o seu histórico de exibição."
      onDismiss={close}
    >
      {() => (
        <div className="sys sys-stack">
          <form
            className="sys-row"
            onSubmit={(e) => {
              e.preventDefault();
              filter({ q: text });
            }}
          >
            <input
              type="search"
              placeholder="Referência ou trecho"
              aria-label="Referência ou trecho"
              maxLength={100}
              value={text}
              onChange={(e) => search(e.target.value)}
            />
            <button className="dh-btn">Pesquisar</button>
          </form>
          <InlineAlert>{error}</InlineAlert>
          <Load source={source}>
            {({ items, total, books }) => (
              <>
                <div className="sys-grid">
                  <Field
                    label="Livro"
                    options={{ all: 'Todos', ...books }}
                    value={query.book}
                    on={(book) => filter({ book })}
                  />
                  <Field
                    label="Tradução"
                    options={{ all: 'Todas', ...translations }}
                    value={query.translation}
                    on={(translation) => filter({ translation })}
                  />
                </div>
                <Pages page={query.page} total={total} size={25} on={(page) => filter({ page })} />
                {!items.length && <p>Nenhum versículo encontrado.</p>}
                {items.map((item) => (
                  <article key={item.id} className="sys-entry">
                    <strong>
                      {item.bookName} {item.chapter}:{item.verse} ·{' '}
                      {translations[item.translationId]}
                    </strong>
                    <p>{item.text}</p>
                    <small>
                      {sources[item.provider]} · {date(item.acquiredAt)} ·{' '}
                      {item.translation.attribution} · {item.translation.license}
                    </small>
                    <p>
                      {item.history[0]
                        ? item.history[0].count +
                          (item.history[0].count === 1 ? ' exibição' : ' exibições') +
                          ' · Última em ' +
                          date(item.history[0].lastAt)
                        : 'Ainda inédito'}
                    </p>
                    <Toggle
                      label="Disponível para exibição"
                      value={item.enabled}
                      disabled={!admin || busy}
                      on={() => toggle(item)}
                    />
                  </article>
                ))}
              </>
            )}
          </Load>
        </div>
      )}
    </PanelDialog>
  );
}
