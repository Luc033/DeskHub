import { useLayoutEffect, useRef, useState } from 'react';
import { Building2, Copy, X } from 'lucide-react';
import { tabs, section, format, name } from './formatCompanyData';
import { writeText } from '../../../lib/attendanceClipboard';
function Fields({ entries, copy }) {
  return (
    <dl className="grid sm:grid-cols-2 gap-3">
      {entries.map(([key, v]) => {
        const nested = v !== null && typeof v === 'object';
        const text = nested ? null : format(key, v);
        return (
          <div
            key={key}
            className={
              'rounded-xl border border-slate-200 dark:border-slate-700 p-3 min-w-0 ' +
              (nested ? 'col-span-full space-y-2' : '')
            }
          >
            <dt className="font-semibold text-xs text-slate-500 dark:text-slate-300">{name(key)}</dt>
            {nested ? (
              !Object.keys(v).length ? (
                <dd>Nenhum registro retornado</dd>
              ) : (
                (Array.isArray(v) ? v : [v]).map((record, i) => (
                  <dd key={i} className="space-y-2">
                    {Array.isArray(v) && (
                      <strong className="text-teal-700 dark:text-teal-300">
                        {['number', 'string'].includes(typeof record?.ano)
                          ? 'Ano ' + record.ano
                          : 'Registro ' + (i + 1)}
                      </strong>
                    )}
                    {record && typeof record === 'object' ? (
                      <Fields entries={Object.entries(record)} copy={copy} />
                    ) : (
                      format(key, record)
                    )}
                  </dd>
                ))
              )
            ) : (
              <dd className="flex justify-between items-start gap-2 mt-1">
                {text}
                {v != null && v !== '' && (
                  <button
                    type="button"
                    className="p-1 text-teal-700 dark:text-teal-300"
                    aria-label={'Copiar ' + name(key)}
                    onClick={() => copy(text)}
                  >
                    <Copy size={15} />
                  </button>
                )}
              </dd>
            )}
          </div>
        );
      })}
    </dl>
  );
}
export default function CompanyDetailsDialog({ snapshot, attached, onClose }) {
  const ref = useRef(null);
  const [tab, select] = useState(tabs[0]);
  const [feedback, set] = useState('');
  useLayoutEffect(() => {
    const el = ref.current,
      prev = document.activeElement;
    el.showModal();
    return () => {
      el.close();
      prev?.focus({ preventScroll: true });
    };
  }, []);
  const p = snapshot.payload;
  const entries = Object.entries(p).filter(([k]) => section(k) === tab);
  const date = (value) => {
    const instant = new Date(value);
    const options = { timeZone: 'America/Sao_Paulo' };
    return (
      instant.toLocaleDateString('pt-BR', options) +
      ' às ' +
      instant.toLocaleTimeString('pt-BR', { ...options, hourCycle: 'h23' })
    );
  };
  return (
    <dialog
      ref={ref}
      aria-labelledby="company-title"
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onClick={(e) => {
        e.stopPropagation();
        if (e.target === ref.current) onClose();
      }}
      onMouseDown={(e) => e.stopPropagation()}
      className="m-auto w-[min(920px,94vw)] h-[min(760px,92dvh)] rounded-2xl bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100 shadow-2xl backdrop:bg-slate-950/60 backdrop:backdrop-blur-sm text-sm [overflow-wrap:anywhere]"
    >
      <div className="flex h-full flex-col overflow-auto">
        <header className="flex gap-3 p-4 sm:p-6 items-start bg-slate-50 dark:bg-slate-800">
          <span className="hidden sm:block bg-teal-100 text-teal-800 rounded-xl p-3">
            <Building2 size={25} />
          </span>
          <div className="flex-1 min-w-0">
            <h2 id="company-title" className="text-xl font-bold">
              Informações cadastrais
            </h2>
            <p className="font-semibold line-clamp-2" title={p.razao_social}>
              {p.razao_social || 'Razão social não informada'}
            </p>
            <p>
              {[format('cnpj', p.cnpj), p.nome_fantasia, p.descricao_situacao_cadastral]
                .filter(Boolean)
                .join(' · ')}
            </p>
            {attached && (
              <p className="text-xs mt-1">
                Consulta complementar posterior ao atendimento · vínculo em {date(attached)}
              </p>
            )}
            <p role="status" className="min-h-4 font-bold text-xs">
              {feedback}
            </p>
          </div>
          <button type="button" aria-label="Fechar cadastro" onClick={onClose}>
            <X size={20} />
          </button>
        </header>
        <nav
          aria-label="Seções cadastrais"
          className="flex flex-wrap border-b dark:border-slate-700 px-3 py-2 gap-1"
        >
          {tabs.map((t) => (
            <button
              key={t}
              type="button"
              aria-pressed={t === tab}
              onClick={() => {
                select(t);
                set('');
              }}
              className="px-3 py-2 rounded-lg font-semibold aria-pressed:bg-[#175676] aria-pressed:text-white hover:ring-1"
            >
              {t}
            </button>
          ))}
        </nav>
        <section key={tab} aria-label={tab} className="flex-1 overflow-auto p-4 sm:p-6 min-h-24" tabIndex={0}>
          {entries.length ? (
            <Fields
              entries={entries}
              copy={async (v) => set((await writeText(v)) ? 'Copiado com sucesso!' : 'Falha ao copiar.')}
            />
          ) : (
            <p>Nenhum registro retornado</p>
          )}
        </section>
        <footer className="flex items-center justify-between gap-2 px-3 py-4 sm:px-4 bg-slate-50 dark:bg-slate-800 text-xs">
          <p className="text-left">
            <strong>Última consulta:</strong>{' '}
            <time dateTime={snapshot.fetchedAt}>{date(snapshot.fetchedAt)}</time>
          </p>
          <button
            type="button"
            className="shrink-0 px-3 sm:px-4 py-2 rounded-lg bg-teal-700 text-white font-bold"
            onClick={onClose}
          >
            Fechar
          </button>
        </footer>
      </div>
    </dialog>
  );
}
