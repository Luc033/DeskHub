import { LoadingIndicator } from './shared/components/LoadingIndicator';
import { useState } from 'react';
import {
  Copy,
  Pencil,
  Archive,
  ArchiveRestore,
  RotateCcw,
  Smile,
} from 'lucide-react';
import { writeText } from './lib/attendanceClipboard';
import PanelDialog from './shared/components/PanelDialog';
import { matches, useCatalog } from './features/emojis/catalog';
import EmojiForm from './features/emojis/EmojiForm';
import Symbol, { Notice } from './features/emojis/Symbol';
export default function Emojis({ searchQuery, toast }) {
  const { items, save, version, loading, error } = useCatalog();
  const [editing, edit] = useState(null),
    [confirm, setConfirm] = useState(null),
    [busy, setBusy] = useState(false),
    [filter, setFilter] = useState('Ativos');
  const visible = items.filter(
    (i) =>
      matches(i, searchQuery) &&
      (filter === 'Arquivados'
        ? i.archivedAt
        : !i.archivedAt &&
          (filter === 'Padrões'
            ? i.defaultKey
            : filter === 'Pessoais'
              ? !i.defaultKey
              : !i.represented)),
  );
  function ask(item, action, label) {
    setConfirm({ item, action, label, version });
  }
  async function apply() {
    setBusy(true);
    try {
      await save(confirm.item, {}, confirm.action, confirm.version);
      toast('Catálogo atualizado.');
    } catch (e) {
      toast(e.message);
    } finally {
      setBusy(false);
      setConfirm(null);
    }
  }
  return (
    <section className="em-hub">
      <div className="mb-5 flex flex-wrap gap-2">
        {['Ativos', 'Pessoais', 'Padrões', 'Arquivados'].map((f) => (
          <button
            key={f}
            aria-pressed={f === filter}
            onClick={() => setFilter(f)}
          >
            {f}
          </button>
        ))}
      </div>
      <Notice />
      {!visible.length && !loading && !error && (
        <p>
          {searchQuery
            ? 'Nenhum resultado para esta pesquisa.'
            : 'Nenhum emoji neste filtro.'}
        </p>
      )}
      <div className="grid sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4 gap-4">
        {visible.map((i) => {
          const archive = i.archivedAt ? 'Reativar' : 'Arquivar';
          return (
            <article key={i.id}>
              <header>
                <span className="em-tile">
                  <Symbol item={i} size={26} />
                </span>
                <div className="min-w-0 flex-1">
                  <h3 title={i.name} className="truncate font-bold">
                    {i.name}
                  </h3>
                  <p className="truncate">
                    {i.command ? ':' + i.command : 'Sem comando'}
                    {i.destination && !i.configured
                      ? ' · Sem ícone'
                      : i.defaultKey
                        ? ' · Padrão'
                        : ''}
                  </p>
                </div>
                <button title="Editar emoji" onClick={() => edit(i)}>
                  <Pencil size={16} />
                </button>
              </header>
              <div className="em-code">
                <code title={i.value} className="truncate flex-1">
                  {i.value}
                </code>
                <button
                  title="Copiar código"
                  onClick={async () =>
                    toast(
                      (await writeText(i.value))
                        ? 'Código copiado!'
                        : 'Falha ao copiar o código.',
                    )
                  }
                >
                  <Copy size={16} />
                </button>
              </div>
              <footer>
                {(i.defaultKey || i.matchedKey) && (
                  <button
                    title="Restaurar padrão"
                    onClick={() =>
                      ask(
                        i,
                        'reset',
                        i.defaultKey
                          ? 'Restaurar padrão'
                          : 'Restaurar aparência',
                      )
                    }
                  >
                    <RotateCcw size={14} />
                    Restaurar
                  </button>
                )}
                <button
                  onClick={() =>
                    ask(i, i.archivedAt ? 'restore' : 'archive', archive)
                  }
                >
                  {i.archivedAt ? (
                    <ArchiveRestore size={14} />
                  ) : (
                    <Archive size={14} />
                  )}
                  {archive}
                </button>
              </footer>
            </article>
          );
        })}
      </div>
      {editing && (
        <EmojiForm
          item={editing}
          onClose={(saved) => {
            edit(null);
            if (saved) toast('Emoji atualizado.');
          }}
        />
      )}
      {confirm && (
        <PanelDialog
          title={confirm.label + '?'}
          icon={Smile}
          busy={busy}
          description={
            confirm.item.name +
            (confirm.action === 'reset'
              ? ' • A aparência original será aplicada a todas as ocorrências do destino.'
              : ' • O texto dos atendimentos será preservado.')
          }
          onDismiss={() => setConfirm(null)}
        >
          {(close) => (
            <div className="dh-actions">
              <button className="dh-btn" disabled={busy} onClick={close}>
                Cancelar
              </button>
              <button className="em-primary" disabled={busy} onClick={apply}>
                {busy && <LoadingIndicator tone="inherit" label="Atualizando emoji" />}
                {confirm.label}
              </button>
            </div>
          )}
        </PanelDialog>
      )}
    </section>
  );
}
