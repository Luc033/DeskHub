import { LoadingIndicator } from '../shared/components/LoadingIndicator';
import { ArrowLeft } from 'lucide-react';
import { useState, useRef, useEffect } from 'react';
import { fields, clock, valuesFor, catalog, tokenFor, ensure } from './engine';
import { simulate, contextFor, withMeta, readMeta } from './run';
import { Input, Choice } from './Controls';

export default function Simulator({ library, flow, go, describe, close, pending }) {
  const [sample, set] = useState({
    type: flow.type === 'ticket' ? 'ticket' : 'phone',
    clientName: 'Mariana',
    descricao: 'Rejeição XXX em NF-e',
    cnpj: '',
    ticket: '#001',
    tratativa: '',
    notes: '',
    time: clock(new Date()),
    opened: '2026-12-21T09:00',
    day: '1',
  });
  const [test, result] = useState(null);
  const prop = (k) => ({ value: sample[k], on: (v) => set({ ...sample, [k]: v }) });
  const [running, setRunning] = useState(false);
  const active = useRef(null);
  useEffect(() => () => active.current?.abort(), []);
  async function run() {
    active.current?.abort();
    const controller = new AbortController();
    active.current = controller;
    const prepare = (input) => simulate(input, controller.signal);
    setRunning(true);
    try {
      const lib = { ...library, presets: [...library.presets] };
      if (pending && !lib.presets.some((p) => p.id === pending.id)) lib.presets.push(pending);
      ensure(
        sample.opened && sample.time && /^[0-6]$/.test(sample.day),
        'Informe abertura, horário e dia de 0 a 6.',
      );
      const now = new Date('2026-12-20T' + sample.time);
      now.setDate(now.getDate() + Number(sample.day));
      const source = withMeta(sample, contextFor('Alex', null));
      const model = {
        tratativa:
          lib.defaults[
            sample.type === 'ticket' ? 'defaultTratativaTicket' : 'defaultTratativaPhone'
          ] || '',
        notes: '',
      };
      source.automationMeta = JSON.stringify({
        ...readMeta(source),
        opened: new Date(sample.opened).toISOString(),
        models: model,
        manual: {
          tratativa: !!sample.tratativa && sample.tratativa !== model.tratativa,
          notes: !!sample.notes,
        },
      });
      ensure(['both', sample.type].includes(flow.type), 'Tipo incompatível.');
      const parallel = ['create', 'confirm', 'lookup'].includes(flow.trigger)
        ? lib.flows
            .map((x) => x.live)
            .filter(
              (f) =>
                f &&
                f.id !== flow.id &&
                f.trigger === flow.trigger &&
                ['both', sample.type].includes(f.type) &&
                (flow.trigger !== 'confirm' || f.field === flow.field),
            )
        : [];
      let plan = await prepare({
        source,
        type: sample.type,
        flows: [flow, ...parallel],
        lib,
        now,
        model,
        preset:
          flow.trigger === 'shortcut' ? lib.presets.find((p) => p.id === flow.shortcut) : null,
        selections: Object.fromEntries(
          Object.keys(fields).map((k) => [k, { from: 0, to: sample[k].length }]),
        ),
      });
      const gate = readMeta(plan.form).dynamic?.field;
      if (gate && sample.confirmed) {
        const second = await prepare({
          source: { ...plan.form, [gate]: sample.confirmed },
          confirmed: gate,
          flows: [flow],
          lib,
          now,
          model,
          type: sample.type,
        });
        plan = {
          ...second,
          usage: {
            steps: plan.usage.steps + second.usage.steps,
            wait: plan.usage.wait + second.usage.wait,
            bytes: plan.usage.bytes + second.usage.bytes,
          },
          trace: [...plan.trace, ...second.trace],
          focus: plan.focus,
          overwrites: [...plan.overwrites, ...second.overwrites],
        };
      }
      result({
        ...plan,
        sample,
        pending,
        flow,
        lib,
        values: valuesFor(plan.form, readMeta(plan.form), lib.vars, now),
      });
    } catch (e) {
      if (controller.signal.aborted) return;
      result({ sample, pending, flow, error: e.message, node: e.node, trace: e.trace });
    } finally {
      if (!controller.signal.aborted) setRunning(false);
    }
  }
  return (
    <section>
      <button onClick={close}>
        <ArrowLeft size={15} aria-hidden="true" /> Configuração
      </button>
      <h3>Cenário fictício</h3>
      <small>Simula seleção integral de cada campo e relógio local do navegador.</small>
      <Choice label="Tipo" options={{ phone: 'Ligação', ticket: 'Ticket' }} {...prop('type')} />
      {Object.entries(fields).map(([k, label]) => (
        <Input
          key={k}
          label={label}
          type={['notes', 'tratativa'].includes(k) ? 'area' : 'text'}
          {...prop(k)}
        />
      ))}
      {flow.nodes.some((n) => n.kind === 'await') && (
        <Input
          data-confirmation="true"
          label="Após confirmação · campo completo"
          {...prop('confirmed')}
        />
      )}
      <Input label="Abertura" type="datetime-local" {...prop('opened')} />
      <Input label="Horário do teste" type="time" {...prop('time')} />
      <Input label="Dia (0 domingo a 6 sábado)" type="number" min="0" max="6" {...prop('day')} />
      <button className="primary" disabled={running} onClick={run}>
        {running && <LoadingIndicator tone="inherit" label="Simulando fluxo" />}
        Simular
      </button>
      {test &&
        (test.pending !== pending || test.sample !== sample || test.flow !== flow ? (
          <p>Resultado desatualizado</p>
        ) : (
          <>
            {test.usage && (
              <p>
                Simulação · {test.usage.steps} passos · espera virtual de {test.usage.wait} ms ·{' '}
                {test.usage.bytes} bytes lógicos
              </p>
            )}
            {test.error && (
              <button role="alert" onClick={() => go({ node: test.node || 'root' })}>
                {test.error}
              </button>
            )}
            {test.trace?.map((t) => (
              <details
                data-state={t.state || 'success'}
                key={t.flowId + ':' + t.node}
                className="dh-result"
              >
                <summary>
                  {t.flowId === flow.id
                    ? describe(flow.nodes.find((n) => n.id === t.node))
                    : t.flow}{' '}
                  · {t.result}
                </summary>
                <pre>
                  Entrada · {t.input ?? '—'}
                  {'\n'}Dependências ·{' '}
                  {t.dependencies
                    ?.map(
                      (id) =>
                        flow.nodes.find((n) => n.id === id)?.name ||
                        fields[id] ||
                        catalog(library.vars).find((v) => v.id === id)?.label ||
                        library.hub.find((h) => h.id === id)?.title ||
                        id,
                    )
                    .join(', ') || '—'}
                  {'\n'}Saída · {t.output ?? '—'}
                  {'\n'}
                  {t.results && (
                    <>
                      {'\n'}Simulação com catálogo carregado ·{' '}
                      {t.ports.found ? 'Correspondência única' : 'Ausente'}
                      {t.results.map((r) => (
                        <span key={r.name} className="block whitespace-pre-wrap break-words">
                          {r.property} · {r.name} →{' '}
                          {library.vars.find((v) => v.id === r.slot)?.name ||
                            'Somente nesta execução'}
                          {'\n'}
                          {r.missing ? 'Ausente · ' : ''}
                          {String(r.value) || '—'}
                        </span>
                      ))}
                    </>
                  )}
                  {t.ports && (
                    <>
                      Valor encontrado · {t.ports.found ? 'Sim' : 'Não'}
                      {t.ports.command && (
                        <>
                          {'\n'}Comando · {t.ports.command}
                        </>
                      )}
                      {t.ports.item && (
                        <>
                          {'\n'}Item ·{' '}
                          {library.hub.find((h) => h.id === t.ports.item)?.title || t.ports.item}
                        </>
                      )}
                    </>
                  )}
                </pre>
                {t.flowId === flow.id && (
                  <button onClick={() => go({ node: t.node })}>Localizar bloco</button>
                )}
              </details>
            ))}
            {test.form && (
              <>
                {test.warnings.map((w, i) => (
                  <button
                    className="warning"
                    key={i}
                    onClick={() => go({ node: w.node || 'root' })}
                  >
                    {w.message}
                  </button>
                ))}
                <h3>Antes → Depois</h3>
                {Object.entries(fields).map(([k, l]) => (
                  <pre key={k}>
                    {l} - {sample[k] || '∅'} → {test.form[k] || '∅'}{' '}
                    {test.resolved[k] && ' ⇒ ' + test.resolved[k]}
                  </pre>
                ))}
                <p>
                  Confirmação - {test.overwrites.map((k) => fields[k]).join(', ') || 'Dispensada'}
                </p>
                <p>
                  Foco -{' '}
                  {test.focus
                    ? fields[test.focus.field] + ' [' + test.focus.from + ', ' + test.focus.to + ']'
                    : 'Preservado'}
                </p>
                <p>
                  Não percorridos -{' '}
                  {flow.nodes
                    .filter((n) => !test.trace.some((t) => t.flowId === flow.id && t.node === n.id))
                    .map(describe)
                    .join(' - ') || 'Nenhum'}
                </p>
                {catalog(test.lib.vars).map((v) => (
                  <p key={v.id}>
                    {tokenFor(v)} → {test.values[v.id] || '∅'}
                  </p>
                ))}
              </>
            )}
          </>
        ))}
    </section>
  );
}
