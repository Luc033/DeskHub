import { memo, useState } from 'react';
import { ChevronDown, Files, FileCheck, Copy, AlertTriangle, LoaderCircle } from 'lucide-react';
import { DropZone, EntryHeader } from '../Entry';

export function BatchEntry({ busy, change, upload, error, selection, back }) {
  return (
    <div className="fe-shell">
      <div className="fe">
        <EntryHeader batch busy={busy} change={change} back={back} />
        <DropZone batch busy={busy} onFiles={upload} error={error} />
        {!!selection.length && <ImportSummary selection={selection} />}
      </div>
    </div>
  );
}
export const ImportSummary = memo(function ImportSummary({ session, selection }) {
  const [page, setPage] = useState(0);
  const rows = session
    ? [
        ...session.errors.map((d) => [d.arquivo, 'Inválido', 'bad']),
        ...Object.values(session.conflicts)
          .flat()
          .map((d) => [d.arquivo, 'Em conflito', 'warn']),
        ...session.duplicates.map((d) => [d.arquivo, 'Duplicado', 'warn']),
        ...session.otherXmls.map((name) => [name, 'Outro XML']),
        ...session.cancellations.map((d) => [d.arquivo, 'Evento']),
        ...session.documents.map((d) => [d.arquivo, 'Processado', 'ok']),
      ]
    : selection.map((d) => [d.name, 'Validando']);
  const counts = [
    selection.length,
    session?.metadata.xmlsValidos,
    session?.duplicates.length,
    session && session.errors.length + Object.values(session.conflicts).flat().length,
  ];
  const sizes = new Map(selection.map((d) => [d.name, d.size]));
  const start = Math.min(page * 10, Math.max(0, Math.floor((rows.length - 1) / 10) * 10));
  return (
    <div className="fe fe-overview">
      <div className="fe-summary">
        {['Arquivos selecionados', 'Arquivos válidos', 'Duplicados', 'Com inconsistências'].map(
          (label, i) => {
            const Icon = [Files, FileCheck, Copy, AlertTriangle][i];
            return (
              <div className="fe-card" key={label}>
                <Icon aria-hidden="true" />
                <div>
                  {label}
                  <strong>{counts[i] ?? '—'}</strong>
                </div>
              </div>
            );
          },
        )}
      </div>
      <details className="fe-card" open={!session || rows.length <= 10}>
        <summary>
          Documentos selecionados ({rows.length})<ChevronDown aria-hidden="true" />
        </summary>
        {session ? (
          <p>
            Validade de leitura dos XMLs, incluindo duplicados. Inconsistências incluem arquivos inválidos e
            versões em conflito. A conferência tributária é separada.
          </p>
        ) : (
          <div role="status">
            <LoaderCircle className="fe-spin" />
            Validando seleção…
            <progress aria-label="Processamento do lote" />
          </div>
        )}
        <ul>
          {rows.slice(start, start + 10).map(([name, status, tone], i) => (
            <li key={start + i}>
              <span>{name}</span>
              {sizes.has(name) && <small>{sizes.get(name).toLocaleString('pt-BR')} bytes</small>}
              <b className={tone}>{status}</b>
            </li>
          ))}
        </ul>
        {rows.length > 10 && (
          <div className="fe-actions">
            <button disabled={!start} onClick={() => setPage(start / 10 - 1)}>
              Anterior
            </button>
            <small aria-live="polite">
              {start + 1} a {Math.min(start + 10, rows.length)} de {rows.length}
            </small>
            <button disabled={start + 10 >= rows.length} onClick={() => setPage(start / 10 + 1)}>
              Próxima
            </button>
          </div>
        )}
      </details>
    </div>
  );
});
