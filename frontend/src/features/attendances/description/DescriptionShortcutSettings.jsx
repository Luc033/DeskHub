import { SkeletonList, LoadingIndicator } from '../../../shared/components/LoadingIndicator';
import { Keys } from './Keys';
import { useRef, useState } from 'react';
import { Zap, Keyboard, Pencil, Trash2, Plus } from 'lucide-react';
import ConfirmDialog from '../../../shared/components/ConfirmDialog';
import PanelDialog from '../../../shared/components/PanelDialog';
import useDescriptionShortcuts from './useDescriptionShortcuts';
import { groups, types, digits, occupied, firstFree, ordered, keyLabel } from './descriptionShortcuts';
import './description.css';

export function ShortcutForm({ initial, rows, save, dismiss, automate }) {
  const [draft, set] = useState(initial);
  const [error, report] = useState('');
  const [busy, lock] = useState(false);
  const pending = useRef(false);
  const others = rows.filter((r) => r.id !== draft.id);
  const taken = (n) => occupied(others, draft.modifier, n);
  const field = (key) => ({
    value: draft[key],
    onChange: (e) => {
      const value = e.target.value;
      set({ ...draft, [key]: key === 'digit' ? Number(value) : value });
      report('');
    },
  });
  async function submit(e) {
    e.preventDefault();
    if (pending.current || taken(draft.digit)) return;
    pending.current = true;
    lock(true);
    try {
      const link = e.nativeEvent.submitter?.value === 'automation';
      if (link && !draft.id) {
        automate(draft);
        return;
      }
      const item = await save(draft);
      dismiss();
      if (link) automate(item);
    } catch (err) {
      report(err.message);
    } finally {
      pending.current = false;
      lock(false);
    }
  }
  return (
    <PanelDialog
      icon={Zap}
      title={draft.id ? 'Editar atalho' : 'Novo atalho'}
      description="A descrição substitui o texto do campo, sem incluir o prefixo."
      busy={busy}
      onDismiss={dismiss}
    >
      {(close) => (
        <form onSubmit={submit} className="mt-4">
          <fieldset disabled={busy} className="grid grid-cols-2 gap-4 text-sm">
            <label className="col-span-2">
              Nome
              <input
                data-initial
                className="dh-input w-full"
                required
                maxLength={80}
                {...field('name')}
              />
            </label>
            <label className="col-span-2">
              Descrição
              <input className="dh-input w-full" required maxLength={500} {...field('description')} />
            </label>
            {['type', 'modifier'].map((k) => (
              <label key={k} className={k === 'type' ? 'col-span-2' : ''}>
                {k === 'type' ? 'Disponibilidade' : 'Grupo'}
                <select className="dh-input w-full" {...field(k)}>
                  {Object.entries(k === 'type' ? types : groups).map(([v, label]) => (
                    <option key={v} value={v}>
                      {label}
                    </option>
                  ))}
                </select>
              </label>
            ))}
            <label>
              Tecla numérica
              <select className="dh-input w-full" {...field('digit')}>
                {digits.map((n) => (
                  <option key={n} value={n} disabled={taken(n)}>
                    Num {n}
                    {taken(n) ? ' · ocupada' : ''}
                  </option>
                ))}
              </select>
            </label>
            <div className="col-span-2 space-y-2">
              <Keys keys={keyLabel(draft.modifier,draft.digit)} />
              <p>Solte Alt antes do número. Prazo de 2 s. F2 também inicia a sequência.</p>
            </div>
            <label className="col-span-2 flex gap-2">
              <input
                type="checkbox"
                role="switch"
                className="appearance-none rounded-full w-9 h-5 bg-slate-400 checked:bg-emerald-500 p-0.5 after:block after:rounded-full after:w-4 after:h-4 after:bg-white checked:after:translate-x-4"
                checked={draft.active}
                onChange={(e) => set({ ...draft, active: e.target.checked })}
              />
              Ativo
            </label>
          </fieldset>
          {(error || taken(draft.digit)) && (
            <p role="alert" className="text-red-600 dark:text-red-300">
              {error || 'Esta posição está ocupada.'}
            </p>
          )}
          <div className="dh-actions">
            <button className="dh-btn" type="button" onClick={close}>
              Cancelar
            </button>
            {automate && (
              <button
                type="submit"
                className="dh-btn"
                value="automation"
                disabled={busy || taken(draft.digit) || !draft.name.trim() || !draft.description.trim()}
              >
                {draft.id ? 'Salvar e abrir automação opcional' : 'Automação opcional'}
              </button>
            )}
            <button
              className="dh-btn dh-primary"
              disabled={busy || taken(draft.digit) || !draft.name.trim() || !draft.description.trim()}
            >
              {busy && <LoadingIndicator tone="inherit" label="Salvando atalho" />}{draft.pending ? 'Voltar ao fluxo' : 'Salvar atalho'}
            </button>
          </div>
        </form>
      )}
    </PanelDialog>
  );
}

export default function DescriptionShortcutSettings({ showToast, automate }) {
  const { rows, loading, error, reload, save } = useDescriptionShortcuts();
  const [edit, setEdit] = useState(null);
  const [remove, setRemove] = useState(null);
  const [message, report] = useState('');
  const [busy, lock] = useState(false);
  const free = firstFree(rows);
  async function toggle(row) {
    lock(true);
    report('');
    try {
      await save({ ...row, active: !row.active });
    } catch (e) {
      report(e.message);
      showToast(e.message);
    } finally {
      lock(false);
    }
  }
  return (
    <section className="dh ds-settings border-t border-slate-200 dark:border-slate-700 pt-6">
      <header className="flex gap-3 items-center flex-wrap">
        <h3 className="font-bold text-lg flex items-center gap-2">
          <Zap size={19} />
          Atalhos de descrição
        </h3>
        {!loading && !error && <span className="text-sm">{rows.length}/30</span>}
        <button
          type="button"
          className="dh-btn dh-primary ml-auto"
          disabled={!free || loading || !!error || busy}
          onClick={() => setEdit({ ...free, name: '', description: '', active: true, type: 'both' })}
        >
          <Plus size={16} />
          Novo atalho
        </button>
      </header>
      <p className="text-sm text-slate-500 dark:text-slate-400 mt-2">
        Alt + D → Num 0–9. Solte o Alt esquerdo e use o grupo desejado em até 2 s. Se o navegador interceptar Alt + D, use F2. Atalhos inativos também reservam a
        posição.
      </p>
      {!free && <p>Limite de 30 atalhos atingido. Exclua um para liberar a posição.</p>}
      {loading && <SkeletonList label="Carregando atalhos" variant="row" />}
      {busy && <LoadingIndicator label="Atualizando atalhos" />}
      {(error || message) && (
        <p role="alert">
          {error || message}{' '}
          <button
            onClick={() => {
              report('');
              reload();
            }}
          >
            Atualizar
          </button>
        </p>
      )}
      {(!loading && !error || rows.length > 0) && <div className="ds-groups grid gap-4 mt-5">
        {Object.entries(groups).map(([key, label]) => (
          <section key={key} data-group={key} className="ds-group">
            <h4 className="flex items-center gap-2 font-bold text-sm">
              <Keyboard size={19} />
              {label}
              {key !== 'none' && ' + Numérico'}
              <span className="ml-auto">{ordered(rows, key).length}/10</span>
            </h4>
            <progress
              aria-label={'Cadastrados em ' + label}
              value={ordered(rows, key).length}
              max="10"
            />
            {!ordered(rows, key).length && !loading && !error && (
              <div className="text-center py-8 space-y-3 text-sm">
                <Keyboard className="mx-auto" size={32} /> <p>Nenhum atalho cadastrado.</p>
                <p>10 posições livres</p>
                <button
                  className="dh-btn"
                  disabled={busy}
                  onClick={() =>
                    setEdit({
                      name: '',
                      description: '',
                      type: 'both',
                      digit: 1,
                      modifier: key,
                      active: true,
                    })
                  }
                >
                  Adicionar atalho
                </button>
              </div>
            )}
            {ordered(rows, key).map((r) => (
              <article
                key={r.id}
                className="py-3 space-y-2 border-t border-slate-200 dark:border-slate-700"
              >
                <div className="flex flex-wrap items-center gap-2">
                  <Keys keys={keyLabel(key, r.digit)} />
                  <small className="ml-auto px-2 py-1 rounded-lg bg-[var(--soft)]">
                    {types[r.type]}
                  </small>
                </div>
                <div className="break-words">
                  <strong className="line-clamp-1" title={r.name}>
                    {r.name}
                  </strong>
                  <p
                    title={r.description}
                    className="line-clamp-2 text-sm text-slate-600 dark:text-slate-300"
                  >
                    {r.description}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <button
                    className="ds-toggle mr-auto"
                    role="switch"
                    aria-label={r.name}
                    disabled={busy}
                    aria-checked={r.active}
                    title={r.active ? 'Desativar atalho' : 'Ativar atalho'}
                    onClick={() => toggle(r)}
                  >
                    <span aria-hidden="true" />
                    {r.active ? 'Ativo' : 'Inativo'}
                  </button>
                  <button disabled={busy} aria-label={'Editar ' + r.name} onClick={() => setEdit(r)}>
                    <Pencil size={16} />
                  </button>
                  <button disabled={busy} aria-label={'Excluir ' + r.name} onClick={() => setRemove(r)}>
                    <Trash2 size={16} />
                  </button>
                </div>
              </article>
            ))}
          </section>
        ))}
      </div>}
      {edit && (
        <ShortcutForm
          automate={automate}
          initial={edit}
          rows={rows}
          save={save}
          dismiss={() => setEdit(null)}
        />
      )}
      {remove && (
        <ConfirmDialog
          danger
          title="Excluir atalho?"
          description={remove.name}
          confirmText="Excluir atalho"
          onDismiss={() => setRemove(null)}
          onConfirm={async () => {
            await save(remove, true);
            setRemove(null);
          }}
        />
      )}
    </section>
  );
}
