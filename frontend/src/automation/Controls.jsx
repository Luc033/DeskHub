import { newDraftId as uid } from '../lib/attendanceDraftStorage';
import { Timer, Info, ArrowUp, ArrowDown, Trash2, Plus } from 'lucide-react';
import * as Select from '@radix-ui/react-select';
import { ChevronDown, Check } from 'lucide-react';
import Picker from './Picker';
import {
  produces,
  hubProperties,
  hubResults,
  maxHubResults,
  outputChoices,
  dataKinds,
  delayMs,
  units,
  prior,
  fields,
  operators,
  modes,
  triggers,
  catalog,
  focuses,
  editors,
  tokenFor,
} from './engine';

export function Input({ label, value, on, type = 'text', ...props }) {
  const Tag = type === 'area' ? 'textarea' : 'input';
  return (
    <label>
      {label}
      <Tag
        type={type}
        value={value ?? ''}
        onChange={(e) => on(type === 'number' ? Number(e.target.value) : e.target.value)}
        {...props}
      />
    </label>
  );
}
export function Choice({ label, options, value, on, ...props }) {
  return (
    <label>
      {label}
      <Select.Root value={Object.hasOwn(options, value) ? String(value) : ''} onValueChange={on}>
        <Select.Trigger className="dh-choice" aria-label={label} {...props}>
          <Select.Value placeholder="Escolher…" />
          <Select.Icon>
            <ChevronDown size={15} />
          </Select.Icon>
        </Select.Trigger>
        <Select.Portal>
          <Select.Content
            position="popper"
            sideOffset={4}
            collisionPadding={10}
            className="dh-choice-list"
          >
            <Select.Viewport>
              {Object.entries(options)
                .filter(([key]) => key)
                .map(([key, text]) => (
                  <Select.Item key={key} value={key} data-choice={key} className="dh-option">
                    <Select.ItemText>{text}</Select.ItemText>
                    <Select.ItemIndicator>
                      <Check size={15} />
                    </Select.ItemIndicator>
                  </Select.Item>
                ))}
            </Select.Viewport>
          </Select.Content>
        </Select.Portal>
      </Select.Root>
    </label>
  );
}
export function Switch({ label, value, on }) {
  return (
    <button
      className="switch"
      type="button"
      aria-label={label}
      role="switch"
      aria-checked={!!value}
      onClick={() => on(!value)}
    />
  );
}
export function Rows({ list, on, children }) {
  return list.map((p, i) => {
    function move(j) {
      const a = list.slice();
      a.splice(i, 1);
      a.splice(j, 0, p);
      on(a);
    }
    return (
      <div className="dh-row" key={i}>
        {children(p, (x) => on(list.map((item, k) => (k === i ? x : item))))}
        <div className="flex gap-1">
          <button title="Mover acima" disabled={!i} onClick={() => move(i - 1)}>
            ↑
          </button>
          <button title="Mover abaixo" disabled={i === list.length - 1} onClick={() => move(i + 1)}>
            ↓
          </button>
          <button title="Remover" onClick={() => on(list.filter((_, j) => j !== i))}>
            Remover
          </button>
        </div>
      </div>
    );
  });
}
const varsFor = (lib) =>
  Object.fromEntries(catalog(lib.vars).map((v) => [v.id, tokenFor(v) + ' - ' + v.label]));
export function Parts({ lib, list, on, simple = false, short = false, editor = false }) {
  const options = {
    text: 'Texto',
    variable: 'Variável',
    ...(lib.available ? { field: 'Campo do atendimento', output: 'Resultado anterior' } : {}),
    ...(!short && !simple ? { hub: 'Hub' } : {}),
    ...(editor ? { model: 'Modelo' } : {}),
  };
  return (
    <>
      {lib.available && list.length > 0 && (
        <div className="dh-formula" aria-label="Composição">
          {list.map((p, i) =>
            p.kind === 'text' ? (
              <span key={i}>{p.text}</span>
            ) : (
              <code key={i}>
                {p.kind === 'output'
                  ? outputLabel(
                      lib.available.find((n) => n.id === p.ref),
                      p,
                    )
                  : fields[p.ref] ||
                    varsFor(lib)[p.ref] ||
                    lib.hub.find((h) => h.id === p.ref)?.title ||
                    p.kind}
              </code>
            ),
          )}
        </div>
      )}
      <Rows list={list} on={on}>
        {(p, set) => {
          return (
            <>
              <Choice
                label="Origem"
                value={p.kind}
                options={options}
                on={(kind) => set(kind === 'text' ? { kind, text: '' } : { kind, ref: '' })}
              />
              {p.kind === 'field' && (
                <Choice
                  label="Campo"
                  options={fields}
                  value={p.ref}
                  on={(ref) => set({ ...p, ref })}
                />
              )}
              {p.kind === 'output' && <Port {...{ p, set }} available={lib.available} />}
              {p.kind === 'text' && (
                <Input
                  label="Conteúdo"
                  type={short ? 'text' : 'area'}
                  value={p.text}
                  on={(text) => set({ ...p, text })}
                />
              )}
              {p.kind === 'variable' && (
                <Choice
                  label="Variável"
                  options={varsFor(lib)}
                  value={p.ref}
                  on={(ref) => set({ ...p, ref })}
                />
              )}
              {p.kind === 'hub' && (
                <Picker
                  hub
                  label="Buscar no Hub"
                  items={lib.hub}
                  value={p.ref}
                  on={(ref) => set({ ...p, ref })}
                />
              )}
            </>
          );
        }}
      </Rows>
      {(!short || !list.length) && (
        <button onClick={() => on([...list, { kind: 'text', text: '' }])}>
          + Adicionar conteúdo
        </button>
      )}
    </>
  );
}
function Port({ p, set, available }) {
  const node = available.find((n) => n.id === p.ref);
  return (
    <>
      <Choice
        label="Resultado anterior"
        options={Object.fromEntries(
          available.map((n) => [
            n.id,
            dataKinds[n.kind] + ' · ' + (n.results?.map((r) => r.name).join(', ') || n.name),
          ]),
        )}
        value={p.ref}
        on={(ref) => set({ kind: 'output', ref })}
      />
      {node ? (
        <Choice
          label="Saída"
          options={outputChoices(node)}
          value={p.port || 'value'}
          on={(port) => set({ ...p, port })}
        />
      ) : (
        <small role="alert">Escolha um resultado produzido em todos os caminhos anteriores.</small>
      )}
    </>
  );
}
function outputLabel(n, p) {
  if (!n) return 'Indisponível';
  return p.port && p.port !== 'value'
    ? outputChoices(n)[p.port] || 'Saída removida'
    : n.name || 'Valor';
}
function HubResults({ n, set, options, lib }) {
  const rows = hubResults(n);
  const save = (results) =>
    set({ results, name: undefined, slot: undefined, optional: undefined, fallback: undefined });
  const properties = hubProperties(n.entity);
  const preview = n.byId ? lib.hub.find((h) => h.id === n.ref && h.kind === n.entity) : null;
  function add() {
    const property =
      Object.keys(properties).find((k) => !rows.some((r) => r.property === k)) || 'value';
    const base = {
      value: 'conteudo',
      title: 'titulo',
      topic: 'categoria',
      registered: 'cadastrado',
      command: 'comando_hub',
      item: 'id_item',
      found: 'encontrado',
    }[property];
    let name = base,
      i = 2;
    while (rows.some((r) => r.name === name)) name = base + '_' + i++;
    save([...rows, { id: uid(), property, name }]);
  }
  return (
    <details open className="hub-results">
      <summary>Resultados ({rows.length})</summary>
      {rows.map((r, i) => {
        const update = (patch) => save(rows.map((x) => (x === r ? { ...r, ...patch } : x)));
        const move = (j) => {
          const a = rows.slice();
          a.splice(i, 1);
          a.splice(j, 0, r);
          save(a);
        };
        const sample =
          preview &&
          {
            value: preview.text,
            title: preview.title,
            topic: preview.topic,
            registered: preview.command,
            command: preview.command,
            item: preview.id,
            found: 'Sim',
          }[r.property];
        return (
          <section key={r.id} className="dh-row">
            <div
              className="hub-result-tools"
              role="group"
              aria-label={'Organizar resultado ' + (i + 1)}
            >
              <strong>Resultado {i + 1}</strong>
              <button type="button" title="Mover acima" disabled={!i} onClick={() => move(i - 1)}>
                <ArrowUp size={15} />
              </button>
              <button
                type="button"
                title="Mover abaixo"
                disabled={i === rows.length - 1}
                onClick={() => move(i + 1)}
              >
                <ArrowDown size={15} />
              </button>
              <button
                type="button"
                title="Remover resultado"
                onClick={() => save(rows.filter((x) => x !== r))}
              >
                <Trash2 size={15} />
              </button>
            </div>
            <Choice
              label="Propriedade"
              options={properties}
              value={r.property}
              on={(property) => update({ property, fallback: '' })}
            />
            <Input label="Nome da saída" value={r.name} on={(name) => update({ name })} />
            <Choice
              label="Publicar em"
              options={{ temp: 'Somente nesta execução', ...options }}
              value={r.slot || 'temp'}
              on={(slot) => update({ slot: slot === 'temp' ? '' : slot })}
            />
            {sample && <small className="line-clamp-2 break-words">Prévia · {sample}</small>}
            {r.property !== 'found' && (
              <details open={!!(r.optional || r.fallback)}>
                <summary>Se ausente</summary>
                <Input
                  label="Valor alternativo"
                  value={r.fallback}
                  on={(fallback) => update({ fallback })}
                />
                <label>
                  <input
                    type="checkbox"
                    checked={!!r.optional}
                    onChange={(e) => update({ optional: e.target.checked })}
                  />{' '}
                  Permitir ausência
                </label>
              </details>
            )}
          </section>
        );
      })}
      <button className="flex items-center" disabled={rows.length >= maxHubResults} onClick={add}>
        <Plus size={15} /> Adicionar resultado
      </button>
      <small>
        Até {maxHubResults} resultados. Duplicidade ou referência excluída interrompe a execução.
      </small>
    </details>
  );
}
function DataInspector({ n, set, props, lib, targets }) {
  if (n.kind === 'delay') {
    const ms = delayMs(n);
    return (
      <section className="dh-wait">
        <h4>
          <Timer size={18} /> Aguardar
        </h4>
        <small>Controle de execução</small>
        <div className="grid grid-cols-2 gap-2">
          <Input type="number" label="Tempo de espera" min={0} step="any" {...props('duration')} />
          <Choice label="Unidade" options={units} {...props('unit')} />
        </div>
        <p role="status" className="flex items-center gap-2 text-xs">
          <Info size={15} />
          {ms
            ? 'A execução continuará após ' + ms.toLocaleString('pt-BR') + ' ms de espera.'
            : 'Informe de 1 a 60.000 ms inteiros.'}
        </p>
        <small>O navegador pode retomar mais tarde em abas suspensas.</small>
      </section>
    );
  }
  const input = n.kind === 'extract',
    lookup = n.kind === 'lookup',
    branch = n.kind === 'switch';
  const options = Object.fromEntries(
    lib.vars.filter((v) => v.kind === 'slot').map((v) => [v.id, tokenFor(v)]),
  );
  const numbered = { type: 'number', min: 1, max: 100000 };
  return (
    <>
      <h4>{dataKinds[n.kind]}</h4>
      {produces(n) && !lookup && (
        <small>{n.slot ? 'Persistente no atendimento' : 'Saída temporária'}</small>
      )}
      {n.kind === 'await' ? (
        <Choice
          label="Campo confirmado"
          options={Object.fromEntries(Object.entries(fields).slice(0, 4))}
          {...props('field')}
        />
      ) : n.kind === 'stop' ? (
        <small>Conclui este caminho sem executar outros blocos.</small>
      ) : (
        <>
          {lookup && (
            <>
              <Choice
                label="Catálogo"
                options={{ Mensagem: 'Mensagem', Emoji: 'Emoji', Rota: 'Rota', Link: 'Link' }}
                {...props('entity')}
              />
              <Choice
                label="Correspondência"
                options={{ key: 'Comando exato', id: 'Referência por ID' }}
                value={n.byId ? 'id' : 'key'}
                on={(k) => set({ byId: k === 'id' })}
              />
            </>
          )}
          {lookup && n.byId ? (
            <Picker
              hub
              label="Item do Hub"
              items={lib.hub.filter((x) => x.kind === n.entity)}
              {...props('ref')}
            />
          ) : (
            <Parts lib={lib} list={n.parts} on={props('parts').on} />
          )}
          {input && (
            <>
              <Choice
                label="Método"
                options={{
                  digits: 'Grupo numérico',
                  word: 'Palavra',
                  numberBetween: 'Número entre delimitadores',
                  between: 'Entre delimitadores',
                  before: 'Antes de',
                  after: 'Depois de',
                  slice: 'Trecho por posição',
                }}
                {...props('method')}
              />
              {['before', 'after', 'between', 'numberBetween'].includes(n.method) && (
                <Input label="Expressão inicial" {...props('left')} />
              )}
              {['between', 'numberBetween'].includes(n.method) && (
                <Input label="Expressão final" {...props('right')} />
              )}
              <Input
                label={n.method === 'slice' ? 'Posição inicial' : 'Ocorrência'}
                {...numbered}
                {...props('index')}
              />
              {n.method === 'slice' && <Input label="Tamanho" {...numbered} {...props('count')} />}
            </>
          )}
          {n.kind === 'transform' && (
            <>
              <Choice
                label="Operação"
                options={{
                  join: 'Concatenar',
                  first: 'Primeiro nome',
                  upper: 'Maiúsculas',
                  lower: 'Minúsculas',
                  trim: 'Remover espaços externos',
                  digits: 'Apenas dígitos',
                  replace: 'Substituir texto',
                }}
                {...props('method')}
              />
              {n.method === 'replace' && (
                <>
                  <Input label="Procurar" {...props('left')} />
                  <Input label="Substituir por" {...props('right')} />
                </>
              )}
            </>
          )}
          {branch ? (
            <>
              <Rows list={n.cases} on={props('cases').on}>
                {(c, change) => (
                  <>
                    <Input label="Caso" value={c.value} on={(value) => change({ ...c, value })} />
                    <Choice
                      label="Destino"
                      value={c.to}
                      options={targets}
                      on={(to) => change({ ...c, to })}
                    />
                  </>
                )}
              </Rows>
              <button
                disabled={n.cases.length >= 20}
                onClick={() => set({ cases: [...n.cases, { value: '', to: 'end' }] })}
              >
                + Adicionar caso
              </button>
              <Choice label="Caminho padrão" options={targets} {...props('next')} />
            </>
          ) : (
            <>
              {lookup ? (
                <HubResults {...{ n, set, options, lib }} />
              ) : (
                <>
                  <Input label="Nome da saída" {...props('name')} />
                  <Choice
                    label="Publicar em"
                    options={{ temp: 'Somente nesta execução', ...options }}
                    value={n.slot || 'temp'}
                    on={(slot) => set({ slot: slot === 'temp' ? '' : slot })}
                  />
                  <Input label="Valor alternativo" {...props('fallback')} />
                  <label>
                    <input
                      type="checkbox"
                      checked={!!n.optional}
                      onChange={(e) => set({ optional: e.target.checked })}
                    />{' '}
                    Permitir ausência
                  </label>
                </>
              )}
            </>
          )}
        </>
      )}
    </>
  );
}
export function Inspector({ flow, set, selected, lib, describe }) {
  const n = flow.nodes.find((x) => x.id === selected);
  const targets = Object.fromEntries([
    ...flow.nodes.filter((x) => x !== n).map((x) => [x.id, describe(x)]),
    ['end', 'Concluir fluxo'],
  ]);
  const props = (k) => ({
    value: (n || flow)[k],
    on: (value) => set({ [k]: value }),
    'data-key': k,
  });
  if (!n)
    return (
      <>
        <Input label="Nome" {...props('name')} />
        <Input label="Descrição" type="area" {...props('description')} />
        <Choice
          label="Contexto"
          options={{ both: 'Ambos', phone: 'Ligação', ticket: 'Ticket' }}
          {...props('type')}
        />
        <Choice
          label="Gatilho"
          options={triggers}
          {...props('trigger')}
          on={(trigger) => set({ trigger, shortcut: null })}
        />
        {flow.trigger === 'shortcut' && (
          <Choice
            label="Atalho"
            options={Object.fromEntries(
              lib.presets.map((p) => [p.id, p.name + ' - ' + p.description]),
            )}
            {...props('shortcut')}
          />
        )}
        {flow.trigger === 'confirm' && (
          <Choice
            label="Campo confirmado"
            options={Object.fromEntries(Object.entries(fields).slice(0, 4))}
            {...props('field')}
          />
        )}
        <Input label="Ordem (menor primeiro)" type="number" min="0" max="999" {...props('order')} />
        <label>
          <input
            type="checkbox"
            checked={!!flow.once}
            onChange={(e) => set({ once: e.target.checked })}
          />{' '}
          Uma vez por atendimento
        </label>
        <small>Desmarque para repetir a cada nova execução.</small>
      </>
    );
  lib = { ...lib, available: prior(flow, n.id) };
  if (Object.hasOwn(dataKinds, n.kind))
    return <DataInspector {...{ n, set, props, lib, targets }} />;
  const editor = editors.includes(n.field),
    short = ['cnpj', 'ticket'].includes(n.field);
  const compatible = Object.fromEntries(
    Object.entries(modes).filter(
      ([k]) =>
        focuses.includes(k) ||
        ['fill', 'set'].includes(k) ||
        (!short && (n.field !== 'clientName' || k === 'replace') && (k !== 'model' || editor)),
    ),
  );
  return (
    <>
      {n.kind === 'if' && <h4>SE - Avaliar condição</h4>}
      {n.kind === 'if' ? (
        <>
          <Choice
            label="Grupo"
            options={{ all: 'Todas (E)', any: 'Qualquer (OU)' }}
            {...props('group')}
          />
          <Rows list={n.rules} on={props('rules').on}>
            {(r, update) => {
              const ops =
                r.field === 'time'
                  ? ['range', 'day']
                  : r.field === 'type'
                    ? ['eq', 'ne']
                    : [
                        'empty',
                        'filled',
                        'eq',
                        'ne',
                        'contains',
                        'not',
                        'starts',
                        'ends',
                        ...(editors.includes(r.field) ? ['original', 'manual'] : []),
                        ...(r.field === 'cnpj' ? ['valid'] : []),
                      ];
              const val = { value: r.value, on: (value) => update({ ...r, value }) };
              return (
                <>
                  <Choice
                    label="Origem"
                    value={r.field}
                    options={{
                      ...fields,
                      type: 'Tipo',
                      time: 'Relógio local',
                      ...Object.fromEntries(
                        Object.entries(varsFor(lib)).map(([k, v]) => ['var:' + k, v]),
                      ),
                    }}
                    on={(field) =>
                      update({
                        field,
                        op: field === 'type' ? 'eq' : field === 'time' ? 'range' : 'filled',
                      })
                    }
                  />
                  <Choice
                    label="Operador de comparação"
                    value={r.op}
                    options={Object.fromEntries(ops.map((k) => [k, operators[k]]))}
                    on={(op) => update({ ...r, op })}
                  />
                  {r.field !== 'type' && r.field !== 'time' && (
                    <>
                      {r.left ? (
                        <>
                          <Parts
                            lib={lib}
                            list={[r.left]}
                            short
                            on={(a) => update({ ...r, left: a[0] })}
                          />
                          <button onClick={() => update({ ...r, left: null })}>
                            Restaurar campo
                          </button>
                        </>
                      ) : (
                        <button
                          onClick={() =>
                            update({ ...r, left: { kind: 'output', ref: '' }, op: 'filled' })
                          }
                        >
                          Avaliar saída anterior
                        </button>
                      )}
                    </>
                  )}
                  {r.op === 'range' ? (
                    <>
                      <Input
                        label="Início"
                        type="time"
                        value={r.from}
                        on={(from) => update({ ...r, from })}
                      />
                      <Input
                        label="Fim"
                        type="time"
                        value={r.to}
                        on={(to) => update({ ...r, to })}
                      />
                    </>
                  ) : r.field === 'type' ? (
                    <Choice
                      label="Tipo"
                      options={{ phone: 'Ligação', ticket: 'Ticket' }}
                      {...val}
                    />
                  ) : (
                    !['empty', 'filled', 'original', 'manual', 'valid'].includes(r.op) && (
                      <>
                        {!r.right && <Input label="Valor" {...val} />}
                        {r.right ? (
                          <>
                            <Parts
                              lib={lib}
                              list={[r.right]}
                              short
                              on={(a) => update({ ...r, right: a[0] })}
                            />
                            <button onClick={() => update({ ...r, right: null })}>
                              Valor fixo
                            </button>
                          </>
                        ) : (
                          <button
                            onClick={() =>
                              update({
                                ...r,
                                value: '',
                                right: { kind: 'field', ref: 'descricao' },
                              })
                            }
                          >
                            Comparar com origem dinâmica
                          </button>
                        )}
                      </>
                    )
                  )}
                </>
              );
            }}
          </Rows>
          <button
            onClick={() => set({ rules: [...n.rules, { field: 'descricao', op: 'filled' }] })}
          >
            + Condição
          </button>
        </>
      ) : (
        <>
          <Choice label="Campo de destino" options={fields} {...props('field')} />
          <Choice label="Modo de edição" options={compatible} {...props('mode')} />
          {['select', 'replace'].includes(n.mode) && (
            <>
              <Input label="Texto alvo" {...props('target')} />
              <Choice
                label="Ocorrência"
                options={{ first: 'Primeira', last: 'Última', number: 'Numerada' }}
                value={typeof n.occurrence === 'number' ? 'number' : n.occurrence}
                on={(v) => set({ occurrence: v === 'number' ? 1 : v })}
              />
              {typeof n.occurrence === 'number' && (
                <Input label="Número" type="number" min="1" {...props('occurrence')} />
              )}
              <label>
                <input
                  type="checkbox"
                  checked={!!n.caseSensitive}
                  onChange={(e) => set({ caseSensitive: e.target.checked })}
                />{' '}
                Diferenciar maiúsculas
              </label>
            </>
          )}
          {['select', 'replace', 'selection', 'cursor'].includes(n.mode) && (
            <Choice
              label="Se não encontrar"
              value={n.skip ? 'skip' : 'stop'}
              options={{ stop: 'Interromper e avisar', skip: 'Ignorar etapa' }}
              on={(v) => set({ skip: v === 'skip' })}
            />
          )}
          {['before', 'after'].includes(n.mode) && (
            <Input label="Separador" type="area" {...props('separator')} />
          )}
          {!focuses.includes(n.mode) && n.mode !== 'model' && (
            <Parts lib={lib} list={n.parts} on={props('parts').on} editor={editor} short={short} />
          )}
        </>
      )}
      {n.kind === 'if' && (
        <>
          <Choice label="ENTÃO - Condição verdadeira" options={targets} {...props('next')} />
          <Choice label="SENÃO - Condição falsa" options={targets} {...props('no')} />
        </>
      )}
    </>
  );
}
