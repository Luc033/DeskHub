import { useState, useEffect } from 'react';
import { fields, catalog, clock, validateVariables, valuesFor, tokenFor } from './engine';
import { contextFor } from './run';
import { newDraftId as uid } from '../lib/attendanceDraftStorage';
import { Input, Choice, Rows, Parts } from './Controls';
const kinds = {
  slot: 'Resultado vinculado ao atendimento',
  fixed: 'Texto fixo',
  field: 'Campo',
  compose: 'Composição',
  if: 'Condicional',
  hours: 'Faixas de horário',
  transform: 'Transformação',
};
function fresh() {
  return {
    id: uid(),
    name: '',
    label: '',
    description: '',
    kind: 'fixed',
    field: 'clientName',
    parts: [],
    op: 'filled',
    ranges: [],
    value: '',
  };
}
function greeting() {
  return {
    ...fresh(),
    name: 'saudacao',
    label: 'Saudação',
    kind: 'hours',
    ranges: [
      { from: '05:00', to: '12:00', value: 'Bom dia' },
      { from: '12:00', to: '18:00', value: 'Boa tarde' },
      { from: '18:00', to: '05:00', value: 'Boa noite' },
    ],
  };
}
export default function Variables({ lib, save, guard }) {
  const [v, set] = useState(null),
    [time, tick] = useState(() => clock(new Date()));
  const dirty = v && !lib.vars.includes(v);
  useEffect(() => {
    guard(dirty ? 'dirty' : '');
    return () => guard('');
  }, [dirty, guard]);
  const choose = (x) => {
    if (!dirty || confirm('Descartar edição atual?')) set(x);
  };
  const prop = (k) => ({ value: v[k], on: (value) => set({ ...v, [k]: value }) });
  const others = lib.vars.filter((x) => x.id !== v?.id);
  const vars = [...others, v];
  let error = '',
    preview = '';
  if (v)
    try {
      validateVariables(vars);
      preview = valuesFor(
        { clientName: 'Mariana Silva', ticket: '#001' },
        contextFor('Alex'),
        vars,
        new Date('2026-12-21T' + time),
      )[v.id];
    } catch (e) {
      error = e.message;
    }
  async function remove() {
    const used = [
      ...lib.flows.map((f) => [f.draft.name, f]),
      ...others.map((x) => [x.label, x]),
      ...Object.entries(lib.bindings).map(([k, b]) => [
        lib.hub.find((x) => x.id === k)?.title || k,
        b,
      ]),
    ].filter(([, x]) => JSON.stringify(x).includes(v.id));
    if (used.length)
      return alert('Revise e desvincule antes de excluir: ' + used.map((x) => x[0]).join(', '));
    if (
      confirm(
        'Excluir ' +
          v.label +
          '? Vínculos em atendimentos abertos ficarão sem valor. Finalizados preservam o histórico.',
      ) &&
      (await save({ vars: others }))
    )
      set(null);
  }
  return (
    <div className="dh-vars">
      <section className="dh-box">
        <h3>Variáveis do sistema</h3>
        {catalog([]).map((x) => (
          <small key={x.id}>{tokenFor(x)}</small>
        ))}
        <h3>Personalizadas</h3>
        {lib.vars.map((x) => (
          <button key={x.id} onClick={() => choose(x)}>
            {tokenFor(x)} - {x.label}
          </button>
        ))}
        <button onClick={() => choose(fresh())}>+ Nova variável</button>
        <button onClick={() => choose(greeting())}>Usar exemplo de saudação</button>
      </section>
      {v && (
        <section className="dh-box">
          <Input label="Nome de uso" {...prop('name')} />
          <Input label="Nome amigável" {...prop('label')} />
          <Input label="Descrição" {...prop('description')} />
          <Choice
            label="Definição"
            options={kinds}
            value={v.kind}
            on={(kind) => set({ ...v, kind, op: kind === 'transform' ? 'trim' : 'filled' })}
          />
          {['field', 'if'].includes(v.kind) && (
            <Choice label="Campo" options={fields} {...prop('field')} />
          )}
          {v.kind === 'compose' && (
            <Parts list={v.parts} on={prop('parts').on} lib={{ vars: others }} simple />
          )}
          {v.kind === 'transform' && (
            <>
              <Choice
                label="Origem"
                options={Object.fromEntries(catalog(others).map((x) => [x.id, x.label]))}
                {...prop('ref')}
              />
              <Choice
                label="Transformar"
                options={{
                  trim: 'Remover espaços externos',
                  first: 'Primeiro nome',
                  upper: 'Maiúsculas',
                  lower: 'Minúsculas',
                }}
                {...prop('op')}
              />
            </>
          )}
          {v.kind === 'if' && (
            <>
              <Choice
                label="Se"
                options={{ filled: 'Preenchido', empty: 'Vazio', eq: 'Igual', contains: 'Contém' }}
                {...prop('op')}
              />
              <Input label="Comparar com" {...prop('target')} />
              <Input label="Senão" {...prop('other')} />
            </>
          )}
          {v.kind === 'hours' && (
            <>
              <p>
                Relógio do navegador - inclui o início e exclui o fim. Lacunas usam o valor padrão
                ou ficam vazias.
              </p>
              <Rows list={v.ranges} on={prop('ranges').on}>
                {(r, update) => (
                  <>
                    <Input
                      label="De"
                      type="time"
                      value={r.from}
                      on={(from) => update({ ...r, from })}
                    />
                    <Input label="Até" type="time" value={r.to} on={(to) => update({ ...r, to })} />
                    <Input label="Texto" value={r.value} on={(value) => update({ ...r, value })} />
                  </>
                )}
              </Rows>
              <button onClick={() => set({ ...v, ranges: [...v.ranges, {}] })}>+ Faixa</button>
            </>
          )}
          {['fixed', 'if', 'hours'].includes(v.kind) && (
            <Input label={v.kind === 'hours' ? 'Valor padrão' : 'Valor'} {...prop('value')} />
          )}
          <Input label="Horário de teste" type="time" value={time} on={tick} />
          {error ? (
            <p role="alert">{error}</p>
          ) : (
            <pre>Prévia - {preview || 'Variável sem valor'}</pre>
          )}
          <button
            disabled={!!error}
            className="primary"
            onClick={async () => {
              const data = await save({ vars });
              if (data) set(data.vars.find((x) => x.id === v.id));
            }}
          >
            Salvar variável
          </button>
          {others.length < lib.vars.length && <button onClick={remove}>Excluir</button>}
        </section>
      )}
    </div>
  );
}
