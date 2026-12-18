import { useState } from 'react';
import { AlertTriangle, CalendarDays, FileText, Phone, Ticket } from 'lucide-react';
import ConfirmDialog from '../../shared/components/ConfirmDialog';

export default function DeleteAttendance({ selection, onDismiss, onConfirm }) {
  const { rows, bulk, date } = selection;
  const row = rows[0];
  const phone = row.type === 'phone';
  const Icon = phone ? Phone : Ticket;
  const [word, setWord] = useState('');
  const count = rows.length;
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
      <div className="dh-card mt-6 p-5 bg-slate-50 dark:bg-slate-900">
        <div className="flex flex-wrap items-center gap-4">
          <span className="rounded-2xl bg-[var(--soft)] text-[var(--teal)] p-3">
            <Icon size={30} />
          </span>
          <div className="border-l border-slate-300 pl-4">
            <strong className="text-xl block mb-1">
              {bulk ? count + ' registro' + (count === 1 ? '' : 's') : `Nº ${row.dailyNumber} · ID interno ${row.number}`}
            </strong>
            <span className="bg-[var(--soft)] text-[var(--teal)] rounded-lg px-3 py-1 font-semibold text-sm">
              {phone ? (bulk ? 'Ligações' : 'Ligação') : bulk ? 'Tickets' : 'Ticket'}
            </span>
          </div>
          <span className="ml-auto text-sm flex items-center gap-2 text-[var(--muted)]">
            <CalendarDays size={19} />
            {bulk
              ? date.split('-').reverse().join('/')
              : new Date(row.openedAt).toLocaleString('pt-BR', {
                  timeZone: 'America/Sao_Paulo',
                  dateStyle: 'short',
                  timeStyle: 'short',
                })}
          </span>
        </div>
        <div className="border-t border-[var(--edge)] mt-4 pt-3 flex gap-3 items-center text-sm">
          <FileText className="shrink-0" />
          <div className="min-w-0 break-words">
            <div className="text-[var(--muted)]">
              {bulk ? 'Registros desta data e tipo' : 'Descrição'}
            </div>
            {bulk ? rows.map((r) => 'Nº ' + r.dailyNumber).join(', ') : row.descricao || 'Sem descrição'}
            {!bulk && row.companyName && <p>{row.companyName}</p>}
            {!bulk && row.ticket && row.ticket !== '#' && <p>Ticket {row.ticket}</p>}
          </div>
        </div>
      </div>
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
