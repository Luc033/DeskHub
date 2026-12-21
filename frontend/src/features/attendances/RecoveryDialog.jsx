import { useState } from 'react';
import {
  Phone,
  Building,
  Hash,
  Ticket,
  CalendarDays,
  FileText,
  Layers,
  FilePenLine,
} from 'lucide-react';
import ConfirmDialog from '../../shared/components/ConfirmDialog';
import { operationalDate } from '../../lib/kpi';

function timestamp(value) {
  const date = new Date(value);
  if (!Number.isFinite(date.getTime())) return 'Data indisponível';
  const zone = { timeZone: 'America/Sao_Paulo' };
  return operationalDate(date) === operationalDate()
    ? 'Hoje, às ' + date.toLocaleTimeString('pt-BR', { ...zone, timeStyle: 'short' })
    : date.toLocaleString('pt-BR', { ...zone, dateStyle: 'short', timeStyle: 'short' });
}

export default function RecoveryDialog({ draft, row, status, conflict, blocked, ...actions }) {
  const [discard, setDiscard] = useState(false);
  if (discard)
    return (
      <ConfirmDialog
        key="discard"
        danger
        title="Descartar rascunho?"
        description="As alterações locais não recuperadas serão descartadas. O atendimento salvo no servidor será preservado."
        confirmText="Confirmar descarte"
        onDismiss={() => setDiscard(false)}
        onConfirm={actions.onDiscard}
      />
    );
  const phone = draft.attendanceType === 'phone';
  const details = [
    [phone ? Phone : Ticket, 'Tipo', phone ? 'Ligação' : 'Ticket'],
    [CalendarDays, 'Última alteração', timestamp(draft.updatedAt)],
    ...(draft.form.clientName ? [[FileText, 'Cliente', draft.form.clientName]] : []),
    [FileText, 'Descrição', draft.form.descricao?.trim() || 'Sem descrição'],
    ...(draft.form.companyName ? [[Building, 'Razão social', draft.form.companyName]] : []),
    ...(draft.form.ticket && draft.form.ticket !== '#' ? [[Hash, 'Ticket', draft.form.ticket]] : []),
    [
      Layers,
      'Estado',
      <span className="text-amber-800 bg-amber-100 dark:text-amber-200 dark:bg-amber-950 rounded-full px-3 py-1 font-semibold">
        Rascunho recuperável
      </span>,
    ],
  ];
  return (
    <ConfirmDialog
      title="Recuperar atendimento"
      description={
        <>
          Encontramos um rascunho que não foi salvo integralmente.
          <br />
          Deseja continuar de onde parou?
        </>
      }
      disabled={blocked}
      confirmText={conflict ? 'Usar minha versão sobre a do servidor' : 'Recuperar atendimento'}
      discardText="Descartar rascunho"
      {...actions}
      onDiscard={() => setDiscard(true)}
    >
      <p className="mt-3 font-semibold">{status}</p>
      {(conflict || blocked) && (
        <section className="text-sm max-h-60 overflow-auto break-words">
          <p>
            {blocked
              ? 'Cópia local preservada para consulta.'
              : 'Compare antes de continuar. Usar sua versão substituirá os campos remotos no próximo salvamento. Para manter o servidor, descarte apenas a cópia local.'}
          </p>
          {Object.entries({
            clientName: 'Cliente',
            descricao: 'Descrição',
            companyName: 'Empresa',
            ticket: 'Ticket',
            cnpj: 'CNPJ',
            category: 'Categoria',
            tratativa: 'Tratativa',
            notes: 'Notas',
            automationMeta: 'Vínculos e contexto',
            cnpjSnapshotId: 'Cadastro',
          }).map(
            ([k, label]) =>
              draft.form[k] !== row?.[k] && (
                <div key={k} className="mt-2 whitespace-pre-wrap">
                  <strong>{label}</strong>
                  <p>Local · {draft.form[k] || '—'}</p>
                  <p>Servidor · {row?.[k] || '—'}</p>
                </div>
              ),
          )}
        </section>
      )}
      <div className="dh-recovery mt-6 flex items-center gap-6 p-4 sm:p-6 rounded-2xl border border-teal-500/20 border-l-[6px] border-l-teal-300 bg-gradient-to-tr from-teal-500/10 to-sky-500/5">
        <FilePenLine
          className="hidden sm:block text-teal-500 mx-4 shrink-0"
          size={68}
          strokeWidth={1.6}
        />
        <dl className="sm:border-l border-teal-600/20 sm:pl-6 flex-1 min-w-0 divide-y divide-teal-600/15">
          {details.map(([symbol, label, value]) => {
            const Icon = symbol;
            return (
              <div
                key={label}
                className="flex items-center gap-x-2 gap-y-1 flex-wrap py-2.5 text-sm sm:text-base"
              >
                <dt className="font-bold flex items-center gap-3">
                  <Icon size={20} className="text-[var(--teal)]" />
                  {label}:
                </dt>
                <dd className="break-words min-w-0 max-w-full line-clamp-3">{value}</dd>
              </div>
            );
          })}
        </dl>
      </div>
    </ConfirmDialog>
  );
}
