import { useState } from 'react';
import { AlertTriangle, CalendarDays, FileText, Phone, Ticket } from 'lucide-react';
import ConfirmDialog from '../../shared/components/ConfirmDialog';

export default function DeleteAttendance({ selection, onDismiss, onConfirm }) {
  const { rows, bulk } = selection;
  const row = rows[0];
  const phone = row.type === 'phone';
  const Icon = phone ? Phone : Ticket;
  const [word, setWord] = useState('');
  const count = rows.length;
  const dates = rows
    .map((r) => new Date(r.openedAt).toLocaleDateString('sv-SE', { timeZone: 'America/Sao_Paulo' }))
    .sort();
  const br = (d) => d.split('-').reverse().join('/');
  const calls = rows.filter((r) => r.type === 'phone').length;
  const done = rows.filter((r) => r.status === 'finalized').length;
  return (
    <ConfirmDialog
      danger
      disabled={bulk && word !== 'EXCLUIR'}
      title={bulk ? 'Excluir atendimentos?' : 'Excluir atendimento?'}
      description={
        <>
          {bulk
            ? 'Os registros selecionados serão excluídos permanentemente.'
            : 'Este atendimento será excluído permanentemente do sistema.'}
          <br />
          Confira os detalhes abaixo antes de confirmar.
        </>
      }
      onDismiss={onDismiss}
      onConfirm={onConfirm}
      confirmText={
        bulk
          ? 'Excluir ' + count + (count === 1 ? ' atendimento' : ' atendimentos')
          : 'Excluir atendimento'
      }
    >
      {bulk ? (
        <div className="dh-card mt-5 p-5 space-y-3">
          <strong className="text-xl">
            {count} {count === 1 ? 'atendimento' : 'atendimentos'}
          </strong>
          <p className="text-sm">
            {br(dates[0])}
            {dates[0] !== dates.at(-1) && ' a ' + br(dates.at(-1))}
          </p>
          <div className="grid grid-cols-2 gap-2 text-sm">
            {[
              [calls, calls === 1 ? 'Ligação' : 'Ligações'],
              [count - calls, count - calls === 1 ? 'Ticket' : 'Tickets'],
              [done, done === 1 ? 'Finalizado' : 'Finalizados'],
              [count - done, 'Em progresso'],
            ].map(([n, label]) => (
              <span key={label} className="bg-[var(--soft)] rounded-xl p-3">
                <b>{n}</b> {label}
              </span>
            ))}
          </div>
          <details className="text-sm">
            <summary className="cursor-pointer">Conferir seleção</summary>
            <div className="max-h-36 overflow-auto">
              {rows.map((r) => (
                <p key={r.id}>
                  {new Date(r.openedAt).toLocaleDateString('pt-BR', { timeZone: 'America/Sao_Paulo' })} ·{' '}
                  {r.type === 'phone' ? 'Ligação' : 'Ticket'} Nº {r.dailyNumber} · ID interno {r.number}
                </p>
              ))}
            </div>
          </details>
        </div>
      ) : (
        <div className="dh-card mt-6 p-5 bg-slate-50 dark:bg-slate-900">
          <div className="flex flex-wrap items-center gap-4">
            <span className="rounded-2xl bg-[var(--soft)] text-[var(--teal)] p-3">
              <Icon size={30} />
            </span>
            <div className="border-l border-slate-300 pl-4">
              <strong className="text-xl block mb-1">
                {`Nº ${row.dailyNumber} · ID interno ${row.number}`}
              </strong>
              <span className="bg-[var(--soft)] text-[var(--teal)] rounded-lg px-3 py-1 font-semibold text-sm">
                {phone ? 'Ligação' : 'Ticket'}
              </span>
            </div>
            <span className="ml-auto text-sm flex items-center gap-2 text-[var(--muted)]">
              <CalendarDays size={19} />
              {new Date(row.openedAt).toLocaleString('pt-BR', {
                timeZone: 'America/Sao_Paulo',
                dateStyle: 'short',
                timeStyle: 'short',
              })}
            </span>
          </div>
          <div className="border-t border-[var(--edge)] mt-4 pt-3 flex gap-3 items-center text-sm">
            <FileText className="shrink-0" />
            <div className="min-w-0 break-words">
              <div className="text-[var(--muted)]">Descrição</div>
              {row.descricao || 'Sem descrição'}
              {row.companyName && <p>{row.companyName}</p>}
              {row.ticket && row.ticket !== '#' && <p>Ticket {row.ticket}</p>}
            </div>
          </div>
        </div>
      )}
      {bulk && (
        <label className="block mt-4">
          Digite EXCLUIR para confirmar
          <input className="dh-input" value={word} onChange={(e) => setWord(e.target.value)} />
        </label>
      )}
      <div className="bg-[var(--rose)] text-[var(--danger)] flex items-center gap-4 rounded-xl p-4 mt-4 text-sm">
        <AlertTriangle className="shrink-0" size={26} />
        <div className="pl-4 border-l border-red-300">
          <strong>Esta ação não pode ser desfeita.</strong>
          <br />
          {bulk
            ? 'As tratativas desses registros também serão removidas.'
            : 'O atendimento será removido junto com sua tratativa final.'}
        </div>
      </div>
    </ConfirmDialog>
  );
}
