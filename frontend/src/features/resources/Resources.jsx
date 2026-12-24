import { useState } from 'react';
import { motion as Motion, useReducedMotion } from 'motion/react';
import {
  FolderSync,
  Package,
  Users,
  Upload,
  Download,
  Library,
  Plus,
  Send,
  Settings2,
  MessageSquare,
  Smile,
  Route,
  Link,
  Bookmark,
  Bot,
  Braces,
  Keyboard,
  FileText,
  Folder,
  Lock,
  Check,
  FileUp,
  TriangleAlert,
} from 'lucide-react';
import PanelDialog from '../../shared/components/PanelDialog';
import { LoadingIndicator } from '../../shared/components/LoadingIndicator';
import { useData, json } from '../system/api';
import { Field, Load, Pages, Toggle } from '../system/Widgets';
import './resources.css';
const types = {
  message: ['Mensagens', MessageSquare],
  emoji: ['Emojis', Smile],
  shortcut: ['Rotas', Route],
  link: ['Links', Link],
  quickLink: ['QuickLinks', Bookmark],
  flow: ['Automações', Bot],
  variable: ['Variáveis', Braces],
  descriptionShortcut: ['Atalhos', Keyboard],
  model: ['Modelos', FileText],
  category: ['Categorias', Folder],
};
const actions = {
  export: ['Exportar recursos', Download],
  import: ['Importar recursos', Upload],
  save: ['Criar pacote', Plus],
  packages: ['Gerenciar pacotes', Settings2],
  load: ['Importar pacote', Upload],
  browse: ['Explorar biblioteca', Library],
  publish: ['Publicar recurso', Send],
  publications: ['Gerenciar publicações', Settings2],
};
const groups = [
  [
    FolderSync,
    'Portabilidade de dados',
    'Importe e exporte seus recursos cadastrados no DeskHub.',
    ['export', 'import'],
  ],
  [
    Package,
    'Pacotes de configuração',
    'Organize automações, mensagens e outros recursos em pacotes reutilizáveis.',
    ['save', 'packages', 'load'],
  ],
  [
    Users,
    'Biblioteca compartilhada',
    'Disponibilize recursos e pacotes para outros usuários do DeskHub.',
    ['browse', 'publish', 'publications'],
  ],
];
const formats = {
  json: 'Estrutura completa',
  zip: 'Manifesto compactado',
  txt: 'Texto simples',
  pdf: 'Documento paginado',
  docx: 'Documento editável',
  csv: 'Tabela de dados',
  xlsx: 'Planilha por tipo',
  md: 'Markdown',
  html: 'Consulta offline',
};
const operations = {
  create: 'Criar',
  update: 'Atualizar existente',
  ignore: 'Ignorar',
  copy: 'Criar cópia',
};
const initial = {
  name: 'Recursos DeskHub',
  description: '',
  version: '1.0',
  format: 'json',
  ids: [],
  choices: {},
  audience: [],
  options: {},
};
export default function Resources({ admin }) {
  const [session, open] = useState(null);
  return (
    <div className="resource-grid">
      {groups.map(([icon, title, desc, buttons]) => {
        const Icon = icon;
        return (
          <section className="sys-card" key={title}>
            <span className="resource-icon">
              <Icon size={26} />
            </span>
            <h3>{title}</h3>
            <p>{desc}</p>
            <div>
              {buttons
                .filter((k) => admin || !['publish', 'publications'].includes(k))
                .map((k, i) => {
                  const [name, SymbolIcon] = actions[k];
                  return (
                    <button
                      className={'dh-btn ' + (i ? '' : 'dh-primary')}
                      key={k}
                      onClick={() => open({ mode: k })}
                    >
                      <SymbolIcon size={16} />
                      {name}
                    </button>
                  );
                })}
            </div>
          </section>
        );
      })}
      {session && (
        <Wizard
          key={session.mode + (session.base?.packageId || '')}
          {...session}
          open={open}
          admin={admin}
        />
      )}
    </div>
  );
}
function Selector({ items, b, set }) {
  const [type, select] = useState('message'),
    [q, search] = useState(''),
    [cat, filter] = useState('all'),
    [page, go] = useState(1);
  const list = items.filter((i) => i.kind === type);
  const found = list.filter(
    (i) =>
      (cat === 'all' || i.category === cat) &&
      [i.name, i.command].join(' ').toLowerCase().includes(q.toLowerCase()),
  );
  const shown = found.slice((page - 1) * 10, page * 10);
  const count = found.filter((i) => b.ids.includes(i.id)).length;
  const chosen = items.filter((i) => b.ids.includes(i.id));
  const required = new Set(chosen.flatMap((i) => i.dependencies));
  function change(rows, add) {
    const ids = new Set(b.ids);
    const byId = new Map(items.map((i) => [i.id, i]));
    function include(id) {
      if (!ids.has(id)) {
        ids.add(id);
        byId.get(id)?.dependencies.forEach(include);
      }
    }
    for (const r of rows)
      if (add) include(r.id);
      else if (!required.has(r.id)) ids.delete(r.id);
    set({ ids: [...ids], format: 'json' });
  }
  return (
    <>
      <div className="resource-select">
        <nav>
          {Object.entries(types).map(([k, [label, icon]]) => {
            const Icon = icon;
            return (
              <button
                key={k}
                aria-pressed={type === k}
                onClick={() => {
                  select(k);
                  filter('all');
                  search('');
                  go(1);
                }}
              >
                <Icon size={17} />
                {label}
                <small>{items.filter((i) => i.kind === k).length}</small>
              </button>
            );
          })}
        </nav>
        <div className="sys-stack">
          <input
            aria-label="Buscar recurso"
            placeholder="Buscar por título ou comando"
            value={q}
            onChange={(e) => {
              search(e.target.value);
              go(1);
            }}
          />
          {list.some((i) => i.category) && (
            <Field
              label="Categoria"
              options={{
                all: 'Todas',
                ...Object.fromEntries(
                  list.filter((i) => i.category).map((i) => [i.category, i.category]),
                ),
              }}
              value={cat}
              on={(v) => {
                filter(v);
                go(1);
              }}
            />
          )}
          <div className="sys-row">
            <button className="dh-btn" onClick={() => change(shown, true)}>
              Esta página
            </button>
            <button
              className="dh-btn"
              aria-pressed={count === 0 ? false : count === found.length ? true : 'mixed'}
              onClick={() => change(found, count !== found.length)}
            >
              {count === found.length && count ? 'Desmarcar' : 'Todos'} ({found.length})
            </button>
            <button className="dh-btn" onClick={() => set({ ids: [], format: 'json' })}>
              Limpar
            </button>
          </div>
          {shown.map((i) => (
            <label className="resource-item" key={i.id}>
              <input
                type="checkbox"
                checked={b.ids.includes(i.id)}
                disabled={required.has(i.id)}
                onChange={(e) => change([i], e.target.checked)}
              />
              <strong title={i.name}>{i.name}</strong>
              {required.has(i.id) && <Lock size={14} aria-label="Obrigatório" />}
              <small>{i.command || i.category}</small>
            </label>
          ))}
          {!shown.length && <p>Nenhum recurso encontrado.</p>}
          <Pages page={page} total={found.length} size={10} on={go} />
        </div>
      </div>
      <strong>
        {chosen.length} {chosen.length === 1 ? 'selecionado' : 'selecionados'} / {required.size}{' '}
        {required.size === 1 ? 'dependência obrigatória' : 'dependências obrigatórias'}
      </strong>
      {chosen.some((i) => i.dynamic) && (
        <p role="status">
          <TriangleAlert size={15} /> Consulta dinâmica. Inclua manualmente os itens ou categorias
          correspondentes.
        </p>
      )}
    </>
  );
}
function Catalog({ items, mode, admin, open, run }) {
  const [q, search] = useState(''),
    [page, go] = useState(1),
    [item, show] = useState(null),
    [remove, ask] = useState(false),
    [kind, setKind] = useState('all'),
    [category, setCat] = useState('all'),
    [sort, order] = useState('new');
  const list = items.filter(
    (i) =>
      (mode === 'browse'
        ? i.publication && i.available
        : mode === 'packages'
          ? !i.publication && i.mine
          : i.publication && (i.mine || admin)) &&
      (kind === 'all' || i.kinds.includes(kind)) &&
      (category === 'all' || i.categories.includes(category)) &&
      [i.name, i.description, i.author].join(' ').toLowerCase().includes(q.toLowerCase()),
  );
  if (sort === 'name') list.sort((a, b) => a.name.localeCompare(b.name));
  if (item) {
    const base = {
      ...initial,
      packageId: item.id,
      name: item.name,
      version: item.version,
      description: item.description,
      audience: item.audience,
      summary: item.items,
      updatedAt: item.updatedAt,
    };
    return (
      <>
        <h3>{item.name}</h3>
        <p>{item.description}</p>
        <strong>Manifesto validado - {item.items.length} recursos</strong>
        <p>
          Versão {item.version} / {item.author}
        </p>
        {item.items.map((r, i) => (
          <div className="resource-item" key={i}>
            {r.kind==='nfeAnalysis'?'Modelo fiscal':types[r.kind][0]}
            <strong>{r.name}</strong>
            <small>{r.dynamic ? 'Consulta dinâmica' : r.dependencies + ' dependências'}</small>
          </div>
        ))}
        <div className="sys-row">
          <button
            className="dh-btn"
            onClick={() => {
              show(null);
              ask(false);
            }}
          >
            Voltar
          </button>
          {item.kinds.includes('nfeAnalysis') ? (
            <button className="dh-btn dh-primary" onClick={()=>mode==='browse'?run('copyFiscal',{packageId:item.id}):run('withdraw',{id:item.id,publication:true})}>
              {mode==='browse'?'Adicionar à minha biblioteca':'Retirar publicação'}
            </button>
          ) : mode === 'browse' ? (
            <button className="dh-btn dh-primary" onClick={() => open({ mode: 'load', base })}>
              Adicionar à minha biblioteca
            </button>
          ) : (
            <>
              {item.mine && (
                <>
                  <button
                    className="dh-btn"
                    onClick={() =>
                      open({
                        mode: item.publication ? 'publish' : 'save',
                        base: { ...base, editId: item.id },
                      })
                    }
                  >
                    Editar informações
                  </button>
                  <button
                    className="dh-btn"
                    onClick={() =>
                      open({
                        mode: item.publication ? 'publish' : 'save',
                        base: {
                          ...base,
                          editId: item.publication ? undefined : item.id,
                          packageId: undefined,
                          summary: undefined,
                          reselect: true,
                        },
                      })
                    }
                  >
                    {item.publication ? 'Nova versão com outros recursos' : 'Alterar recursos'}
                  </button>
                  <button
                    className="dh-btn"
                    onClick={() => open({ mode: item.publication ? 'publish' : 'save', base })}
                  >
                    {item.publication ? 'Nova versão' : 'Duplicar'}
                  </button>
                  <button className="dh-btn" onClick={() => open({ mode: 'export', base })}>
                    Exportar
                  </button>
                  {admin && !item.publication && (
                    <button className="dh-btn" onClick={() => open({ mode: 'publish', base })}>
                      Publicar
                    </button>
                  )}
                </>
              )}
              {item.available && (
                <button
                  className="dh-btn"
                  onClick={() =>
                    remove
                      ? run('withdraw', { id: item.id, publication: item.publication })
                      : ask(true)
                  }
                >
                  {remove
                    ? 'Confirmar retirada'
                    : item.publication
                      ? 'Retirar publicação'
                      : 'Excluir pacote'}
                </button>
              )}
            </>
          )}
        </div>
      </>
    );
  }
  return (
    <>
      <input
        placeholder="Buscar por nome ou autor"
        aria-label="Buscar"
        value={q}
        onChange={(e) => {
          search(e.target.value);
          go(1);
        }}
      />
      <div className="sys-grid">
        <Field
          label="Tipo"
          options={{
            all: 'Todos',
            ...Object.fromEntries(Object.entries(types).map(([id, [label]]) => [id, label])),
          }}
          value={kind}
          on={(v) => {
            setKind(v);
            go(1);
          }}
        />
        <Field
          label="Categoria"
          options={{
            all: 'Todas',
            ...Object.fromEntries(items.flatMap((i) => i.categories).map((c) => [c, c])),
          }}
          value={category}
          on={(v) => {
            setCat(v);
            go(1);
          }}
        />
        <Field
          label="Ordenar"
          options={{ new: 'Recentes', name: 'Nome' }}
          value={sort}
          on={order}
        />
      </div>
      {!list.length && <p>Nenhum resultado disponível.</p>}
      {list.slice((page - 1) * 10, page * 10).map((i) => (
        <button
          className="resource-item"
          key={i.id}
          onClick={() => run('details', { packageId: i.id }, (d) => show({ ...i, ...d }))}
        >
          <Package size={19} />
          <strong>{i.name}</strong>
          <small>
            {i.description && (
              <>
                {i.description}
                <br />
              </>
            )}
            {i.itemCount} recursos / {i.author} / v{i.version} /{' '}
            {new Date(i.updatedAt).toLocaleDateString('pt-BR')} {!i.available && 'Retirada'}
          </small>
        </button>
      ))}
      <Pages page={page} total={list.length} size={10} on={go} />
    </>
  );
}
function ValidationSummary({ preview }) {
  if (!preview) return <p>Confira os recursos e os vínculos do pacote antes da importação.</p>;
  const { results, issues = {}, blocked } = preview;
  const indicators = [
    ['Válidos', blocked ? '—' : results.length],
    ['Incompatíveis', issues.incompatible],
    [
      'Duplicados',
      issues.duplicates ?? (blocked ? undefined : results.filter((r) => r.existing).length),
    ],
    ['Dependências ausentes', issues.missing],
    ['Erros de leitura', issues.errors],
  ];
  return (
    <>
      <div className="resource-validation">
        {indicators.map(([label, count]) => (
          <div key={label}>
            <strong>{count ?? (blocked ? '—' : 0)}</strong>
            {label}
          </div>
        ))}
      </div>
      {blocked ? (
        <p role="alert">
          Importação bloqueada. Confira o formato, a integridade e as dependências do arquivo.
          Nenhum recurso foi gravado.
        </p>
      ) : (
        <p role="status">Validação concluída. Revise os conflitos antes de importar.</p>
      )}
    </>
  );
}
function Wizard({ mode, open, admin, base = initial }) {
  const catalog = ['browse', 'packages', 'publications'].includes(mode),
    importing = ['import', 'load'].includes(mode);
  const [b, update] = useState(base),
    [step, go] = useState(0),
    [busy, wait] = useState(false),
    [error, fail] = useState(''),
    [done, finish] = useState(''),
    [preview, review] = useState(null);
  const set = (patch) => update((prev) => ({ ...prev, ...patch }));
  const source = useData(
    'resources/' + (catalog ? 'catalog' : importing || base.packageId ? 'catalog' : 'inventory'),
  );
  const reduce = useReducedMotion();
  const [title, Icon] = actions[mode];
  const steps = catalog
    ? []
    : importing
      ? [...(base.packageId ? [] : ['Arquivo']), 'Validação', 'Conflitos', 'Revisão']
      : [
          ...(mode === 'export' ? [] : ['Identificação']),
          ...(base.packageId ? [] : ['Recursos']),
          ...(mode === 'export' ? ['Formato'] : []),
          ...(mode === 'publish' ? ['Destinatários'] : []),
          'Revisão',
        ];
  const current = steps[step],
    last = step === steps.length - 1;
  const rows =
    b.summary?.map((r, index) => ({ ...r, id: index })) ||
    source.data?.filter((i) => b.ids.includes(i.id)) ||
    [];
  const results = preview?.results || [];
  const updating = results.some((r) => r.op === 'update');
  async function run(path, body = b, callback) {
    if (busy) return;
    wait(true);
    fail('');
    try {
      const result = await json('resources/' + path, 'POST', body);
      if (callback) callback(result);
      else if (path === 'export') {
        const a = document.createElement('a');
        a.href = URL.createObjectURL(
          new Blob([Uint8Array.from(atob(result.file), (c) => c.charCodeAt(0))]),
        );
        a.download =
          b.name.replace(/[^a-zA-Z0-9À-ÿ _-]/g, '') + '.' + (result.extension || b.format);
        a.click();
        setTimeout(() => URL.revokeObjectURL(a.href), 1000);
        finish('Arquivo exportado.');
      } else
        finish(
          path === 'apply'
            ? Object.entries(operations)
                .map(
                  ([key, label]) =>
                    label + ' (' + result.results.filter((r) => r.op === key).length + ')',
                )
                .join(' / ') + ' / Rejeitados (0)'
            : 'Operação concluída.',
        );
    } catch (error) {
      fail(
        error.message?.startsWith('Limite atingido') || error.message?.startsWith('Dados desatualizados')
          ? error.message
          : 'Operação recusada. Confira formato, vínculos, permissões e conflitos. Atualize os dados antes de tentar novamente.',
      );
    } finally {
      wait(false);
    }
  }
  function file(f) {
    if (!f || busy) return;
    const format = f.name.split('.').pop().toLowerCase();
    if (!['zip', 'json', 'csv', 'xlsx'].includes(format) || f.size > 2800000 || !f.size) {
      fail('Escolha JSON, ZIP, CSV ou XLSX de até 2,8 MB.');
      set({ file: null });
      return;
    }
    const reader = new FileReader();
    wait(true);
    reader.onload = () => {
      set({
        format,
        file: reader.result.split(',')[1],
        filename: f.name + ' (' + f.size + ' bytes)',
        choices: {},
        confirmUpdates: false,
      });
      review(null);
      wait(false);
      fail('');
    };
    reader.onerror = () => {
      fail('Falha de leitura.');
      wait(false);
    };
    reader.readAsDataURL(f);
  }
  function advance() {
    if (last)
      return run(importing ? 'apply' : mode, { ...b, confirm: true, token: preview?.token });
    if (importing && (current === 'Arquivo' || current === 'Conflitos' || !preview))
      return run('preview', b, (data) => {
        review(data);
        go(step + 1);
      });
    go(step + 1);
  }
  return (
    <PanelDialog
      wide
      busy={busy}
      title={title}
      icon={Icon}
      description={
        base.packageId ? base.name : 'Revise informações pessoais antes de compartilhar.'
      }
      onDismiss={() => open(null)}
    >
      {(dismiss) => (
        <div className="sys resource-dialog">
          {!done && (
            <ol>
              {steps.map((s, i) => (
                <li key={s} aria-current={i === step ? 'step' : undefined}>
                  <span>{i < step ? <Check size={14} /> : i + 1}</span>
                  {s}
                </li>
              ))}
            </ol>
          )}
          <Motion.div
            className="sys-stack resource-body"
            key={step}
            initial={reduce ? false : { opacity: 0, y: 4 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.16 }}
          >
            {done ? (
              <strong role="status">{done}</strong>
            ) : (
              <>
                {catalog && (
                  <Load source={source}>
                    {(items) => <Catalog {...{ items, mode, admin, open, run }} />}
                  </Load>
                )}
                {current === 'Recursos' && b.reselect && (
                  <p role="status">
                    Selecione a composição completa. A revisão substitui a seleção anterior somente
                    após salvar.
                  </p>
                )}
                {current === 'Recursos' && (
                  <Load source={source}>{(items) => <Selector {...{ items, b, set }} />}</Load>
                )}
                {['Identificação', 'Formato'].includes(current) && (
                  <label className="sys-stack">
                    Nome {current === 'Formato' ? 'do arquivo' : ''}
                    <input
                      maxLength={90}
                      value={b.name}
                      onChange={(e) => set({ name: e.target.value })}
                    />
                  </label>
                )}
                {current === 'Identificação' && (
                  <>
                    <label>
                      Versão
                      <input value={b.version} onChange={(e) => set({ version: e.target.value })} />
                    </label>
                    <label>
                      Descrição
                      <textarea
                        maxLength={600}
                        value={b.description}
                        onChange={(e) => set({ description: e.target.value })}
                      />
                    </label>
                  </>
                )}
                {current === 'Destinatários' && <Recipients {...{ b, set }} />}
                {current === 'Formato' && (
                  <>
                    <div className="resource-grid">
                      {Object.entries(formats).map(([k, v]) => (
                        <button
                          className="resource-item"
                          key={k}
                          disabled={
                            ['csv', 'xlsx'].includes(k) &&
                            (b.packageId ||
                              rows.some(
                                (i) => i.bound || ['model', 'flow', 'variable'].includes(i.kind),
                              ))
                          }
                          aria-pressed={b.format === k}
                          onClick={() => set({ format: k })}
                        >
                          <FileText size={18} />
                          <strong>.{k}</strong>
                          {v}
                        </button>
                      ))}
                    </div>
                    {['pdf', 'md', 'docx', 'txt', 'html'].includes(b.format) &&
                      ['titles', 'commands', 'categories', 'metadata', 'separate'].map((k) => (
                        <Toggle
                          key={k}
                          label={
                            {
                              titles: 'Incluir títulos',
                              commands: 'Incluir comandos',
                              categories: 'Organizar por categoria',
                              metadata: 'Incluir identificação do pacote',
                              separate: 'Um arquivo por recurso em ZIP',
                            }[k]
                          }
                          value={b.options[k] ?? !['metadata', 'separate'].includes(k)}
                          on={(v) => set({ options: { ...b.options, [k]: v } })}
                        />
                      ))}
                  </>
                )}
                {current === 'Arquivo' && (
                  <label
                    className="resource-drop"
                    onDragOver={(e) => e.preventDefault()}
                    onDrop={(e) => {
                      e.preventDefault();
                      file(e.dataTransfer.files[0]);
                    }}
                  >
                    <FileUp size={36} />
                    {b.filename || 'Arraste ou selecione um arquivo'}
                    <small>JSON, ZIP, CSV ou XLSX do DeskHub</small>
                    <input
                      className="sr-only"
                      type="file"
                      accept=".json,.zip,.csv,.xlsx"
                      onChange={(e) => file(e.target.files[0])}
                    />
                  </label>
                )}
                {current === 'Validação' && <ValidationSummary preview={preview} />}
                {current === 'Conflitos' && (
                  <>
                    {!results.some((r) => r.existing) && <p>Sem conflitos.</p>}
                    {results
                      .filter((r) => r.existing)
                      .map((r) => (
                        <div key={r.id} className="resource-conflict">
                          <span>
                            Importado<strong>{r.name}</strong>
                          </span>
                          <span>
                            No sistema<strong>{r.existing}</strong>
                          </span>
                          <Field
                            label="Ação"
                            options={Object.fromEntries(r.options.map((k) => [k, operations[k]]))}
                            value={b.choices[r.id] || r.op}
                            on={(v) =>
                              set({ choices: { ...b.choices, [r.id]: v }, confirmUpdates: false })
                            }
                          />
                        </div>
                      ))}
                  </>
                )}
                {current === 'Revisão' && (
                  <>
                    <h3>{b.filename || b.name}</h3>
                    <p>
                      {mode === 'export'
                        ? b.format.toUpperCase()
                        : 'Versão ' + (preview?.version || b.version)}{' '}
                      / {(importing ? results : rows).length} recursos
                    </p>
                    {mode === 'export' &&
                      b.options.separate &&
                      ['pdf', 'md', 'docx', 'txt', 'html'].includes(b.format) && (
                        <p>
                          ZIP documental para leitura. Para reimportar, escolha o formato ZIP com
                          manifesto.
                        </p>
                      )}
                    {mode === 'publish' && (
                      <strong>
                        {b.audience.length
                          ? b.audience.length + ' destinatários'
                          : 'Todos os usuários autorizados'}
                      </strong>
                    )}
                    {(importing ? results : rows).map((i) => (
                      <div className="resource-item" key={i.id}>
                        <strong>{i.name}</strong>
                        {i.op ? operations[i.op] : types[i.kind][0]}
                        {i.dynamic && ' / Consulta dinâmica'}
                      </div>
                    ))}
                    {importing && results.some((r) => r.op === 'copy') && (
                      <p>
                        Cópias recebem um novo nome e ficam sem comando para evitar duplicidades.
                      </p>
                    )}
                    {importing && <p>As automações serão importadas desativadas.</p>}
                    {updating && (
                      <Toggle
                        label="Confirmo a substituição dos recursos e vínculos selecionados"
                        value={!!b.confirmUpdates}
                        on={(v) => set({ confirmUpdates: v })}
                      />
                    )}
                  </>
                )}
              </>
            )}
          </Motion.div>
          {error && (
            <p role="alert" className="text-red-600">
              {error}
            </p>
          )}
          <footer className="sys-row justify-end">
            {busy && <LoadingIndicator label="Processando" />}
            {!done && step > 0 && (
              <button
                className="dh-btn"
                disabled={busy}
                onClick={() => {
                  fail('');
                  go(step - 1);
                }}
              >
                Voltar
              </button>
            )}
            <button className="dh-btn" disabled={busy} onClick={dismiss}>
              {done || catalog ? 'Fechar' : 'Cancelar'}
            </button>
            {!catalog && !done && (
              <button
                className="dh-btn dh-primary"
                onClick={advance}
                disabled={
                  busy ||
                  !b.name.trim() ||
                  (current === 'Recursos' && !b.ids.length) ||
                  (current === 'Validação' && preview?.blocked) ||
                  (current === 'Arquivo' && !b.file) ||
                  (last && updating && !b.confirmUpdates) ||
                  (current === 'Destinatários' && b.restrict && !b.audience.length)
                }
              >
                {last
                  ? importing
                    ? 'Importar'
                    : mode === 'export'
                      ? 'Exportar arquivo'
                      : mode === 'publish'
                        ? 'Publicar'
                        : 'Salvar pacote'
                  : 'Continuar'}
              </button>
            )}
          </footer>
        </div>
      )}
    </PanelDialog>
  );
}
function Recipients({ b, set }) {
  const source = useData('resources/users');
  const [q, search] = useState('');
  return (
    <>
      <Toggle
        label="Usuários selecionados"
        value={b.restrict ?? !!b.audience.length}
        on={(v) => set({ restrict: v, audience: [] })}
      />
      {(b.restrict ?? !!b.audience.length) && (
        <>
          <input placeholder="Buscar usuário" value={q} onChange={(e) => search(e.target.value)} />
          <Load source={source}>
            {(items) =>
              items
                .filter((i) => i.name.toLowerCase().includes(q.toLowerCase()))
                .map((i) => (
                  <label className="resource-item" key={i.id}>
                    <input
                      type="checkbox"
                      checked={b.audience.includes(i.id)}
                      onChange={(e) =>
                        set({
                          restrict: true,
                          audience: e.target.checked
                            ? [...b.audience, i.id]
                            : b.audience.filter((id) => id !== i.id),
                        })
                      }
                    />
                    {i.name}
                  </label>
                ))
            }
          </Load>
        </>
      )}
    </>
  );
}
