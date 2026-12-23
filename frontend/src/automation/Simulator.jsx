import { LoadingIndicator } from '../shared/components/LoadingIndicator';
import SimulationResults from './SimulationResults';
import './simulation.css';
import { ArrowLeft, ClipboardCheck, SlidersHorizontal, Play, RefreshCw } from 'lucide-react';
import { useState, useRef, useEffect } from 'react';
import { fields, clock, valuesFor, ensure } from './engine';
import { simulateScenario } from './scenario';
import { contextFor, withMeta, readMeta } from './run';
import { Input, Choice } from './Controls';

export default function Simulator({ library, flow, locate, simulation, close, pending }) {
  const [saved] = useState(() => simulation.current);
  const [tab, switchTab] = useState(saved?.tab || 'scenario');
  const [sample, set] = useState(
    saved?.sample ?? {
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
    },
  );
  const [test, result] = useState(saved?.test ?? null);
  useEffect(() => {
    simulation.current = { sample, test, tab };
  }, [simulation, sample, test, tab]);
  const stale = test && (test.pending !== pending || test.sample !== sample || test.flow !== flow);
  const scroll = useRef(null);
  const showing = tab === 'result';
  useEffect(() => {
    scroll.current?.scrollTo(0, 0);
  }, [tab, test]);
  const prop = (k) => ({ value: sample[k], on: (v) => set({ ...sample, [k]: v }) });
  const [runId, bump] = useState(0);
  const [running, setRunning] = useState(false);
  const active = useRef(null);
  useEffect(() => () => active.current?.abort(), []);
  async function run() {
    active.current?.abort();
    const controller = new AbortController();
    active.current = controller;
    const prepare = (input) => simulateScenario(input, controller.signal);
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
      const plan = await prepare({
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
      if (controller.signal.aborted) return;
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
      result({
        sample,
        pending,
        flow,
        lib: library,
        error: e.message,
        code: e.code,
        node: e.node,
        trace: e.trace ?? [],
      });
    } finally {
      if (!controller.signal.aborted) {
        setRunning(false);
        bump((id) => id + 1);
        switchTab('result');
      }
    }
  }
  return (
    <section className="sim">
      <nav aria-label="Simulação">
        <button aria-pressed={!showing} onClick={() => switchTab('scenario')}>
          <SlidersHorizontal size={16} /> Cenário
        </button>
        <button aria-pressed={showing} disabled={!test} onClick={() => switchTab('result')}>
          <ClipboardCheck size={16} /> Resultado
        </button>
      </nav>
      <div ref={scroll} className="dh-scroll" aria-busy={running}>
        {showing ? (
          <SimulationResults key={runId} test={test} stale={stale} locate={locate} />
        ) : (
          <fieldset disabled={running}>
            <button onClick={close}>
              <ArrowLeft size={15} aria-hidden="true" /> Configuração
            </button>
            <h3>Cenário fictício</h3>
            <small>Simula seleção integral de cada campo e relógio local do navegador.</small>
            <Choice
              label="Tipo"
              options={{ phone: 'Ligação', ticket: 'Ticket' }}
              {...prop('type')}
            />
            {Object.entries(fields).map(([k, label]) => (
              <Input
                key={k}
                label={label}
                type={['notes', 'tratativa'].includes(k) ? 'area' : 'text'}
                {...prop(k)}
              />
            ))}
            {flow.nodes.some((n) => n.kind === 'await') && (
              <>
                <Input
                  data-confirmation="true"
                  label="Após confirmação - campo completo (opcional)"
                  {...prop('confirmed')}
                />
                <small>
                  Em branco, usa o valor informado no campo do cenário. Sem os dois valores, aguarda
                  confirmação.
                </small>
              </>
            )}
            <Input label="Abertura" type="datetime-local" {...prop('opened')} />
            <Input label="Horário do teste" type="time" {...prop('time')} />
            <Input
              label="Dia (0 domingo a 6 sábado)"
              type="number"
              min="0"
              max="6"
              {...prop('day')}
            />
          </fieldset>
        )}
      </div>
      <button className="sim-run" disabled={running} onClick={run}>
        {running ? (
          <LoadingIndicator tone="inherit" label="Simulando fluxo" />
        ) : showing ? (
          <RefreshCw size={15} />
        ) : (
          <Play size={15} />
        )}
        {showing ? 'Simular novamente' : 'Simular'}
      </button>
    </section>
  );
}
