import { useState, useRef, useEffect } from 'react';
import {
  ArrowLeft,
  LayoutTemplate,
  Files,
  FileCheck,
  Copy,
  Ban,
  CalendarDays,
  Upload,
  Layers3,
  FileArchive,
  ShieldCheck,
  Table2,
  Sigma,
  ListFilter,
  ArrowDownUp,
  Play,
  AlertTriangle,
  Info,
} from 'lucide-react';
import { LoadingIndicator } from '../../../shared/components/LoadingIndicator';
import PanelDialog from '../../../shared/components/PanelDialog';
import { Section, Metric } from '../components/Fiscal';
import Reader from '../Reader';
import { call, initial, titles } from './config';
import Models from './Models';
import Results from './Results';
import { SelectFields, Filters } from './Filters';
function Issues({ s }) {
  return (
    <p>
      {s.errors.length} XMLs ilegíveis, {Object.keys(s.conflicts).length} chaves em conflito e{' '}
      {Object.values(s.conflicts).flat().length} versões isoladas. Os arquivos excluídos e seus itens não
      entram nos totais.
    </p>
  );
}
export default function Workspace({ onBack }) {
  const [s, save] = useState(null),
    [pending, hold] = useState(null),
    [busy, wait] = useState(false),
    [err, fail] = useState(''),
    [modal, dialog] = useState(''),
    [tab, select] = useState('Documentos');
  const [cfg, configure] = useState(initial()),
    [result, update] = useState(null),
    [query, remember] = useState(null),
    [file, confirmFile] = useState(null),
    [reader, read] = useState(null);
  const origin = useRef(null),
    position = useRef(0);
  const change = (patch) => configure({ ...cfg, ...patch });
  async function job(fn) {
    if (busy) return;
    fail('');
    wait(true);
    try {
      await fn();
    } catch (e) {
      fail(e.message);
    } finally {
      wait(false);
    }
  }
  function accept(session) {
    save(session);
    hold(null);
    dialog('');
    update(null);
    remember(null);
    configure((prev) => ({
      ...prev,
      filters: prev.filters.map((f) => (f.parameter ? { ...f, value: '', end: '' } : f)),
    }));
  }
  const polling = useRef(null);
  useEffect(() => () => polling.current?.abort(), []);
  function upload(e) {
    const input = e.target,
      f = input.files[0];
    if (!f) return;
    const data = new FormData();
    data.append('file', f);
    data.append('staged', '1');
    input.value = '';
    job(async () => {
      const controller = new AbortController();
      polling.current = controller;
      let next = await call('import', data);
      let delay = 200;
      while (next.ticket) {
        if (controller.signal.aborted) return;
        await new Promise((resolve) => {
          const timer = setTimeout(resolve, delay);
          controller.signal.onabort = () => { clearTimeout(timer); resolve(); };
        });
        if (controller.signal.aborted) return;
        next = await call('progress', { ticket: next.ticket });
        delay = Math.min(delay * 2, 3000);
      }
      if (controller.signal.aborted) return;
      polling.current = null;
      next.filename = f.name;
      if (next.active) accept(next);
      else if (next.errors.length) hold(next);
      else {
        // Only swap the active analysis after the browser receives the import.
        const activated = await call('confirm', { id: next.id });
        accept({ ...activated, filename: f.name });
      }
    });
  }
  const run = (body) =>
    job(async () => {
      const data = await call('query', body);
      remember(body);
      update(data);
    });
  const info = s ? { id: s.id, revision: s.revision } : {};
  function openNote(row, newTab = false) {
    const args = { ...info, ref: row._id };
    if (newTab) {
      const url = new URL(location.pathname, location.origin);
      url.hash = 'fiscal/' + s.id + '/' + row._id + '/' + (row._item || '');
      window.open(url, '_blank', 'noopener');
      return;
    }
    position.current = origin.current.closest('.overflow-y-auto')?.scrollTop || 0;
    job(async () => {
      const note = await call('document', args);
      read({ note, item: row._item });
      dialog('');
      origin.current.closest('.overflow-y-auto')?.scrollTo(0, 0);
    });
  }
  const [link] = useState(() => location.hash.match(/^#fiscal\/([a-f0-9]+)\/([a-f0-9]+)\/(\d*)$/));
  useEffect(() => {
    if (!link) return;
    let active = true;
    call('document', { id: link[1], ref: link[2] })
      .then((note) => {
        if (active) read({ note, item: link[3] || null });
      })
      .catch((e) => fail(e.message));
    return () => {
      active = false;
    };
  }, [link]);
  function back() {
    if (link) {
      history.replaceState(history.state, '', location.pathname);
      onBack();
      return;
    }
    read(null);
    requestAnimationFrame(() => origin.current?.closest('.overflow-y-auto')?.scrollTo(0, position.current));
  }
  function exportFile(data) {
    if (s.errors.length || Object.keys(s.conflicts).length) confirmFile(data);
    else job(() => call('export', data));
  }
  const tabs = s
    ? {
        Documentos: s.documents,
        Duplicidades: s.duplicates,
        Eventos: s.cancellations,
        'Outros XMLs': s.otherXmls,
        Erros: s.errors,
      }
    : {};
  return (
    <>
      {reader && <Reader {...reader} back={back} />}
      <div ref={origin} hidden={!!reader}>
        <div className="nf nf-stack">
          <div className="nf-row">
            <button onClick={onBack}>
              <ArrowLeft />
              Voltar
            </button>
            <h2 className="mr-auto text-xl font-semibold">Analisador de NF-e em lote</h2>
            {busy && <LoadingIndicator size="sm" />}
            <button onClick={() => dialog('models')}>
              <LayoutTemplate />
              Modelos de análise
            </button>
          </div>
          {err && (
            <p className="text-red-600" role="alert">
              {err}
            </p>
          )}
          <div className="grid gap-6 xl:grid-cols-[340px_minmax(0,1fr)]">
            <aside className="flex flex-col gap-2 xl:sticky xl:top-0 xl:max-h-[76vh]">
              <div className="space-y-2 overflow-y-auto">
                <Section title="Escopo" icon={Layers3}>
                  <div className="nf-row">
                    {['note', 'item'].map((v, i) => (
                      <button key={v} aria-pressed={cfg.scope === v} onClick={() => configure(initial(v))}>
                        {i ? 'Itens' : 'Notas fiscais'}
                      </button>
                    ))}
                  </div>
                </Section>
                <Section title="Arquivos" icon={FileArchive}>
                  {s && <p className="mb-2 break-all">{s.filename}</p>}
                  <label className="nf-upload">
                    <Upload />
                    {s ? 'Substituir ZIP' : 'Importar ZIP'}
                    <input className="sr-only" type="file" accept=".zip" disabled={busy} onChange={upload} />
                  </label>
                  {s && (
                    <button
                      onClick={() =>
                        job(async () => {
                          await call('close', info);
                          accept(null);
                        })
                      }
                    >
                      Remover lote
                    </button>
                  )}
                </Section>
                <Section title="Situação dos documentos" icon={ShieldCheck} initial={false}>
                  {['AUTORIZADA', 'CANCELADA', 'REJEITADA', 'DENEGADA', 'PENDENTE', 'DESCONHECIDA'].map(
                    (k) => (
                      <label key={k}>
                        <input
                          type="checkbox"
                          checked={cfg.statuses.includes(k)}
                          onChange={() =>
                            change({
                              statuses: cfg.statuses.includes(k)
                                ? cfg.statuses.filter((x) => x !== k)
                                : [...cfg.statuses, k],
                            })
                          }
                        />
                        {k === 'PENDENTE' ? 'Sem protocolo' : k}
                      </label>
                    ),
                  )}
                </Section>
                <Section title="Tipo de resultado" icon={Table2}>
                  <div className="space-y-1">
                    {['Análise agrupada', 'Registros individuais'].map((t, i) => (
                      <button
                        key={t}
                        aria-pressed={cfg.grouped === !i}
                        onClick={() => change({ grouped: !i })}
                      >
                        {t}
                      </button>
                    ))}
                  </div>
                </Section>
                {(cfg.grouped ? ['groups', 'metrics'] : ['columns']).map((k) => (
                  <Section
                    key={k}
                    title={{ groups: 'Agrupamentos', metrics: 'Métricas', columns: 'Campos do resultado' }[k]}
                    icon={k === 'metrics' ? Sigma : Layers3}
                  >
                    <SelectFields config={cfg} kind={k} change={change} />
                  </Section>
                ))}
                <Section
                  key={cfg.name}
                  title={'Filtros (' + cfg.filters.length + ')'}
                  icon={ListFilter}
                  initial={!!cfg.filters.length}
                >
                  <Filters config={cfg} change={change} />
                </Section>
                <Section title="Ordenação" icon={ArrowDownUp} initial={false}>
                  <select
                    aria-label="Ordenar"
                    value={cfg.sort}
                    onChange={(e) => change({ sort: e.target.value })}
                  >
                    <option value="">Original</option>
                    {(cfg.grouped ? [...cfg.groups, 'count', ...cfg.metrics] : cfg.columns).map((k) => (
                      <option key={k} value={k}>
                        {titles[k]}
                      </option>
                    ))}
                  </select>
                  <label>
                    <input type="checkbox" checked={cfg.desc} onChange={() => change({ desc: !cfg.desc })} />
                    Decrescente
                  </label>
                </Section>
              </div>
              <button
                className="nf-primary shrink-0 justify-center w-full"
                disabled={!s || busy}
                onClick={() => run({ ...cfg, ...info, page: 0, size: 50 })}
              >
                <Play />
                Analisar
              </button>
            </aside>
            <div className="nf-stack">
              {s ? (
                <>
                  <div className="nf-box nf-import-summary space-y-4">
                    <div className="nf-row">
                      <h3 className="mr-auto">Resumo da importação</h3>
                      <button
                        onClick={() => {
                          select('Documentos');
                          dialog('details');
                        }}
                      >
                        <Info />
                        Detalhes da importação
                      </button>
                    </div>
                    <div className="nf-metrics nf-summary">
                      {['XMLs', 'Documentos únicos', 'Duplicidades', 'Canceladas', 'Eventos', 'Erros'].map(
                        (t, i) => (
                          <Metric
                            icon={[Files, FileCheck, Copy, Ban, CalendarDays, AlertTriangle][i]}
                            key={t}
                            title={t}
                            value={
                              [
                                s.metadata.arquivosXml,
                                s.documents.length,
                                s.duplicates.length,
                                s.documents.filter((d) => d.status === 'CANCELADA').length,
                                s.cancellations.length,
                                s.errors.length,
                              ][i]
                            }
                          />
                        ),
                      )}
                    </div>
                    {Object.keys(s.conflicts).length > 0 && (
                      <button
                        onClick={() => {
                          select('Duplicidades');
                          dialog('details');
                        }}
                      >
                        <AlertTriangle />
                        Resolver conflitos ({Object.keys(s.conflicts).length})
                      </button>
                    )}
                  </div>
                  {result && (
                    <Results
                      key={JSON.stringify([query.detail,result.columns])}
                      result={result}
                      run={run}
                      query={query}
                      openNote={openNote}
                      exportFile={exportFile}
                    />
                  )}
                </>
              ) : (
                <div className="nf-box">
                  Importe um arquivo ZIP com até 2.000 XMLs para iniciar a análise.
                </div>
              )}
            </div>
          </div>
        </div>
        {modal === 'models' && (
          <Models
            config={cfg}
            apply={(c) => {
              configure(c);
              dialog('');
            }}
            close={() => dialog('')}
          />
        )}
        {pending && (
          <PanelDialog
            title="Importação com ressalvas"
            icon={AlertTriangle}
            onDismiss={() =>
              job(async () => {
                await call('discard', { id: pending.id });
                hold(null);
              })
            }
          >
            {() => (
              <div className="nf nf-stack">
                <p>
                  {pending.metadata.arquivosXml} XMLs encontrados. {pending.metadata.xmlsValidos} lidos.
                </p>
                <Issues s={pending} />
                {pending.errors.map((e, i) => (
                  <p key={i}>
                    {e.arquivo} - {e.erro}
                  </p>
                ))}
                <p role="alert">{err}</p>
                <div className="nf-row">
                  <button
                    disabled={busy}
                    onClick={() =>
                      job(async () => {
                        await call('discard', { id: pending.id });
                        hold(null);
                      })
                    }
                  >
                    {s ? 'Manter análise anterior' : 'Cancelar'}
                  </button>
                  <button
                    disabled={busy}
                    onClick={() =>
                      job(async () =>
                        accept({
                          ...(await call('confirm', { id: pending.id })),
                          filename: pending.filename,
                        }),
                      )
                    }
                  >
                    Usar novo lote
                  </button>
                </div>
              </div>
            )}
          </PanelDialog>
        )}
        {file && (
          <PanelDialog
            title="Exportar resultado parcial?"
            icon={AlertTriangle}
            onDismiss={() => confirmFile(null)}
          >
            {() => (
              <div className="nf nf-stack">
                <Issues s={s} />
                <p role="alert">{err}</p>
                <div className="nf-row">
                  <button onClick={() => confirmFile(null)}>Cancelar</button>
                  <button
                    disabled={busy}
                    onClick={() =>
                      job(async () => {
                        await call('export', { ...file, confirmed: true });
                        confirmFile(null);
                      })
                    }
                  >
                    Exportar resultado parcial
                  </button>
                </div>
              </div>
            )}
          </PanelDialog>
        )}
        {modal === 'details' && s && (
          <PanelDialog wide title="Detalhes da importação" icon={FileArchive} onDismiss={() => dialog('')}>
            {() => (
              <div className="nf nf-stack">
                <nav>
                  {Object.keys(tabs).map((k) => (
                    <button key={k} aria-pressed={tab === k} onClick={() => select(k)}>
                      {k}
                    </button>
                  ))}
                </nav>
                {tab === 'Duplicidades' &&
                  Object.entries(s.conflicts).map(([group, refs]) => (
                    <div className="nf-box" key={group}>
                      <b>Chave {refs[0].chave}</b>
                      {refs.map((ref) => (
                        <div key={ref.id} className="nf-row">
                          {ref.arquivo} - {ref.status} - R$ {ref.vNF}
                          <button onClick={() => openNote({ _id: ref.id }, true)}>
                            Conferir em nova aba
                          </button>
                          <button
                            disabled={busy}
                            onClick={() =>
                              job(async () => {
                                const next = await call('resolve', { ...info, group, ref: ref.id });
                                save({ ...next, filename: s.filename });
                                dialog('');
                                update(null);
                                if (query) {
                                  const body = { ...query, revision: next.revision, page: 0, detail: null };
                                  remember(body);
                                  update(await call('query', body));
                                }
                              })
                            }
                          >
                            Usar esta versão
                          </button>
                        </div>
                      ))}
                    </div>
                  ))}
                {tabs[tab].map((r, i) => (
                  <div key={i} className="nf-row break-all">
                    {typeof r === 'string'
                      ? r
                      : [r.arquivo, r.chave, r.status, r.tipoEvento, r.cStat, r.erro, r.arquivoOriginal]
                          .filter(Boolean)
                          .join(' - ')}
                    {r.id && <button onClick={() => openNote({ _id: r.id })}>Abrir no leitor</button>}
                  </div>
                ))}
              </div>
            )}
          </PanelDialog>
        )}
      </div>
    </>
  );
}
