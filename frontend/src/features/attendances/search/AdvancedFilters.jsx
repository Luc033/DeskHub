import { useState } from 'react';
import {
  SlidersHorizontal,
  Search,
  CalendarDays,
  History,
  Headphones,
  Layers,
  Tag,
  IdCard,
  Users,
  Hash,
  SearchCheck,
  KeyRound,
  Ban,
  FileSearch,
  ArrowUpDown,
  Trash2,
  PhoneCall,
  Ticket,
  X,
  ChevronDown,
} from 'lucide-react';
import PanelDialog from '../../../shared/components/PanelDialog';
import { defaults, fields, periods, types, statuses, modes, sorts } from './search';
import logo from '../../../assets/logo.ico';

function Group({ icon, title, className = '', children }) {
  const Icon = icon;
  return (
    <fieldset className={'min-w-0 ' + className}>
      <legend className="mb-2 font-bold text-[15px]">
        <span className="flex items-center gap-2">
          <Icon size={20} />
          {title}
        </span>
      </legend>
      {children}
    </fieldset>
  );
}
function TermField({ title, items, onChange }) {
  const [text, setText] = useState('');
  function commit() {
    const values = text
      .split(',')
      .map((t) => t.trim())
      .filter(Boolean);
    if (values.length) onChange([...new Set([...items, ...values])]);
    setText('');
  }
  return (
    <div className="dh-input flex flex-wrap items-center gap-1">
      {items.map((item) => (
        <button
          key={item}
          className="dh-chip"
          type="button"
          aria-label={'Remover ' + item}
          onClick={() => onChange(items.filter((t) => t !== item))}
        >
          {item}
          <X size={14} />
        </button>
      ))}
      <input
        className="min-w-24 w-24 flex-1 !outline-none bg-transparent"
        aria-label={title}
        placeholder="Separe por vírgula ou Enter"
        maxLength={150}
        value={text}
        onChange={(e) => setText(e.target.value)}
        onBlur={commit}
        onKeyDown={(e) => {
          if (['Enter', ','].includes(e.key)) {
            e.preventDefault();
            commit();
          }
        }}
      />
    </div>
  );
}
export default function AdvancedFilters({
  filters,
  query,
  categories,
  categoryError,
  onApply,
  onDismiss,
  count,
}) {
  const [categoryQuery, searchCategory] = useState('');
  const [draft, setDraft] = useState(filters);
  const [reset, setReset] = useState(0);
  function set(key, value) {
    setDraft((d) => ({ ...d, [key]: value }));
  }
  function toggle(key, value) {
    const list = draft[key];
    set(key, list.includes(value) ? list.filter((k) => k !== value) : [...list, value]);
  }
  function select(key, label, options) {
    return (
      <select
        aria-label={label}
        className="dh-input"
        value={draft[key]}
        onChange={(e) => set(key, e.target.value)}
      >
        {Object.entries(options).map(([k, v]) => (
          <option key={k} value={k}>
            {v}
          </option>
        ))}
      </select>
    );
  }
  const invalidDate =
    draft.period === 'custom' &&
    ((!draft.from && !draft.to) || (draft.from && draft.to && draft.from > draft.to));
  const error = invalidDate
    ? 'Informe um período válido.'
    : [draft.number, draft.dailyNumber].some(v => v && (!/^\d+$/.test(v) || +v < 1 || +v > 2147483647))
      ? 'Informe um número diário e um ID interno válidos nos campos preenchidos.'
      : !draft.fields.length &&
          (draft.required.length ||
            draft.excluded.length ||
            query
              .replace(
                /-?(cnpj|empresa|ticket|descricao|tratativa|anotacoes|atendimento|interno|di[aá]rio):("[^"]+"|\S+)/gi,
                '',
              )
              .replace(/\bOR\b/gi, '')
              .trim())
        ? 'Selecione pelo menos um campo de pesquisa.'
        : (draft.cnpj && !/[a-z0-9]/i.test(draft.cnpj)) ||
            (draft.ticket && !/[a-z0-9]/i.test(draft.ticket))
          ? 'Confira o CNPJ e o número do ticket.'
          : '';
  const total = count(draft);
  return (
    <PanelDialog
      wide
      icon={SlidersHorizontal}
      title="Filtros avançados"
      description="Refine sua pesquisa no histórico de atendimentos."
      onDismiss={onDismiss}
    >
      {(close) => (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!error) onApply(draft);
          }}
        >
          <div className="dh-brand">
            <img src={logo} width="36" alt="" />
            Desk<span className="text-[var(--teal)]">Hub</span>
          </div>
          <div className="flex flex-wrap items-center gap-3 rounded-xl bg-sky-500/10 px-4 py-3 my-5 text-sm">
            <Search className="shrink-0" size={22} />
            <span className="min-w-0 break-words mr-auto">
              Busca atual: <strong>{query || 'Sem termo'}</strong>
            </span>
            <span className="inline-flex gap-2 items-center bg-[var(--surface)] rounded-full px-3 py-1">
              <History size={17} />
              {periods[draft.period]}
            </span>
            <strong className="dh-chip">
              {total} {total === 1 ? 'filtro ativo' : 'filtros ativos'}
            </strong>
          </div>
          <div className="grid gap-x-6 gap-y-5 md:grid-cols-6">
            <Group icon={CalendarDays} title="Período" className="md:col-span-2">
              {select('period', 'Período', periods)}
              {select('reference', 'Referência da data', {
                openedAt: 'Abertura',
                closedAt: 'Finalização',
              })}
              {draft.period === 'custom' && (
                <div className="grid gap-2 mt-2">
                  {['from', 'to'].map((k) => (
                    <input
                      className="dh-input"
                      type="date"
                      key={k}
                      aria-label={k === 'from' ? 'Data inicial' : 'Data final'}
                      value={draft[k]}
                      onChange={(e) => set(k, e.target.value)}
                    />
                  ))}
                </div>
              )}
            </Group>
            <Group icon={Headphones} title="Tipo de atendimento" className="md:col-span-2">
              <div className="dh-segment">
                {Object.entries({ '': 'Todos', ...types }).map(([k, v]) => (
                  <button
                    key={k}
                    type="button"
                    aria-pressed={draft.type === k}
                    onClick={() => set('type', k)}
                  >
                    {k === 'phone' ? (
                      <PhoneCall size={16} />
                    ) : k === 'ticket' ? (
                      <Ticket size={16} />
                    ) : null}
                    {v}
                  </button>
                ))}
              </div>
            </Group>
            <Group icon={Layers} title="Status" className="md:col-span-2">
              {select('status', 'Status', { '': 'Todos os status', ...statuses })}
            </Group>
            <Group icon={Tag} title="Categoria" className="md:col-span-2">
              <details
                className="relative"
                onBlur={(e) => {
                  if (!e.currentTarget.contains(e.relatedTarget)) e.currentTarget.open = false;
                }}
              >
                <summary className="dh-input flex items-center justify-between cursor-pointer">
                  <span className="truncate">
                    {draft.categories.join(', ') || 'Todas as categorias'}
                  </span>
                  <ChevronDown size={18} />
                </summary>
                <div className="absolute left-0 right-0 mt-1 bg-[var(--surface)] rounded-xl border border-[var(--edge)] z-10 shadow-xl p-2 max-h-52 overflow-auto">
                  <input
                    className="dh-input"
                    aria-label="Pesquisar categoria"
                    placeholder="Buscar categoria"
                    value={categoryQuery}
                    onChange={(e) => searchCategory(e.target.value)}
                  />
                  {categoryError && (
                    <p role="alert">Falha ao obter categorias históricas. Reabra os filtros.</p>
                  )}
                  {categories
                    .filter((c) => c.toLowerCase().includes(categoryQuery.toLowerCase()))
                    .map((c) => (
                      <label key={c} className="flex gap-2 items-center p-2 text-sm cursor-pointer">
                        <input
                          type="checkbox"
                          checked={draft.categories.includes(c)}
                          onChange={() => toggle('categories', c)}
                        />
                        {c}
                      </label>
                    ))}
                </div>
              </details>
              {draft.categories.map((c) => (
                <button
                  type="button"
                  key={c}
                  className="dh-chip mt-1 mr-1"
                  onClick={() => toggle('categories', c)}
                >
                  {c}
                  <X size={14} />
                </button>
              ))}
            </Group>
            {[
              [IdCard, 'cnpj', 'CNPJ', '00.000.000/0000-00'],
              [Users, 'company', 'Razão social', 'Digite a razão social'],
              [Hash, 'ticket', 'Número do ticket', 'Ex.: 12345'],
              [FileSearch, 'description', 'Descrição do atendimento', 'Trecho da descrição'],
              [Hash, 'dailyNumber', 'Número diário', 'Ex.: 3'],
              [Hash, 'number', 'ID interno global', 'Ex.: 3980'],
            ].map(([icon, key, title, hint]) => (
              <Group key={key} icon={icon} title={title} className="md:col-span-2">
                <input
                  className="dh-input"
                  aria-label={title}
                  value={draft[key]}
                  placeholder={hint}
                  maxLength={100}
                  onChange={(e) => set(key, e.target.value)}
                />
                {!['number', 'dailyNumber'].includes(key) &&
                  select(
                    key + 'Match',
                    'Correspondência de ' + title,
                    key === 'description'
                      ? { contains: 'Contém', exact: 'Frase exata', all: 'Todas as palavras' }
                      : key === 'company'
                        ? { contains: 'Contém', exact: 'Exata' }
                        : { exact: 'Exato', partial: 'Parcial' },
                  )}
              </Group>
            ))}
            <p className="md:col-span-6 text-sm text-[var(--muted)]">
              Use <code>diario:3</code> para o terceiro atendimento de cada dia e tipo,{' '}
              <code>interno:3980</code> ou <code>atendimento:3980</code> para o ID global e{' '}
              <code>ticket:12345</code> para o número do ticket.
            </p>
            <Group icon={SearchCheck} title="Modo de busca" className="md:col-span-6">
              <p className="text-xs text-[var(--muted)] mb-2">
                {
                  {
                    smart: 'Considera grafias próximas e sinônimos técnicos.',
                    exact: 'Busca a sequência no mesmo campo.',
                    all: 'Exige todos os termos nos campos selecionados.',
                    any: 'Basta um dos termos gerais.',
                  }[draft.mode]
                }
              </p>
              <div className="dh-options">
                {Object.entries(modes).map(([k, v]) => (
                  <label key={k}>
                    <input
                      type="radio"
                      name="mode"
                      checked={draft.mode === k}
                      onChange={() => set('mode', k)}
                    />
                    {v}
                  </label>
                ))}
              </div>
            </Group>
            {[
              [KeyRound, 'required', 'Palavras obrigatórias'],
              [Ban, 'excluded', 'Palavras excluídas'],
            ].map(([icon, key, label]) => (
              <Group key={key + reset} title={label} icon={icon} className="md:col-span-3">
                <TermField title={label} items={draft[key]} onChange={(v) => set(key, v)} />
              </Group>
            ))}
            <Group title="Campos pesquisados" icon={FileSearch} className="md:col-span-3">
              <div className="dh-options">
                {Object.entries(fields).map(([k, v]) => (
                  <label key={k}>
                    <input
                      type="checkbox"
                      checked={draft.fields.includes(k)}
                      onChange={() => toggle('fields', k)}
                    />
                    {v}
                  </label>
                ))}
              </div>
              <div className="flex flex-wrap gap-2 text-xs text-[var(--teal)] mt-2">
                <button type="button" onClick={() => set('fields', Object.keys(fields))}>
                  Selecionar todos
                </button>
                <button type="button" onClick={() => set('fields', defaults.fields)}>
                  Restaurar seleção padrão
                </button>
              </div>
            </Group>
            <Group title="Ordenação" icon={ArrowUpDown} className="md:col-span-3">
              {select('sort', 'Ordenação dos resultados', sorts)}
            </Group>
          </div>
          {error && (
            <p role="alert" className="text-[var(--danger)] mt-4">
              {error}
            </p>
          )}
          <div className="flex flex-wrap items-center gap-3 mt-6 border-t py-3 border-[var(--edge)] bg-[var(--surface)] sticky bottom-0 z-20">
            <button
              type="button"
              className="flex gap-2 items-center text-[var(--teal)] font-bold mr-auto"
              onClick={() => {
                setDraft(defaults);
                setReset(reset + 1);
              }}
            >
              <Trash2 size={18} />
              Limpar filtros
            </button>
            <button type="button" className="dh-btn sm:min-w-36" onClick={close}>
              Cancelar
            </button>
            <button type="submit" disabled={!!error} className="dh-btn dh-primary sm:min-w-52">
              <Search size={18} />
              Aplicar filtros
            </button>
          </div>
        </form>
      )}
    </PanelDialog>
  );
}
