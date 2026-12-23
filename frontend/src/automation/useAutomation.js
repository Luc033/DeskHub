import { useLayoutEffect, useRef, useState, useEffect } from 'react';
import { sessionMarker } from '../lib/api';
import { newRun, checkFlows } from './runtime';
import { fault } from './budget';
import { empty, rememberFlowNames } from './client';
import { binding, fields, editors, valuesFor, resolve } from './engine';
import { executePlan, readMeta, withMeta } from './run';
import { writeEditor } from './bindings';

export default function useAutomation({
  form,
  setForm,
  session,
  submitting,
  editorType,
  tratativaRef,
  notesRef,
  getDefaultTratativa,
  notify,
  onDescription,
  open,
}) {
  const [lib, set] = useState(empty),
    [undo, remember] = useState(null);
  const [status, setStatus] = useState('idle');
  const current = useRef(null);
  const [progress, display] = useState(null);
  const cancel = () => current.current?.cancel();
  useLayoutEffect(
    () => () => {
      current.current?.cancel();
      requestId.current++;
    },
    [],
  );
  const requestId = useRef(0);
  const [now, tick] = useState(() => new Date());
  const visible = useRef(false);
  useLayoutEffect(() => {
    visible.current = open;
    return () => {
      visible.current = false;
    };
  }, [open]);
  const latest = useRef(null),
    pending = useRef(null),
    last = useRef({}),
    dirty = useRef({});
  const refs = { tratativa: tratativaRef, notes: notesRef };
  const meta = readMeta(form);
  const linked = meta.dynamic;
  const stale = !!linked?.field && linked.source !== form[linked.field];
  function detach() {
    if (!linked || meta.snapshot || submitting.current || !lib.version) return;
    const ids = new Set(lib.vars.filter((v) => v.kind === 'slot').map((v) => v.id));
    const next = { ...form },
      m = { ...meta };
    for (const k of editors) {
      const kept = [];
      let offset = 0;
      for (const s of m[k]) {
        if (!ids.has(s.id)) {
          kept.push({ ...s, from: s.from + offset, to: s.to + offset });
          continue;
        }
        const value = values?.[s.id] || '';
        next[k] = next[k].slice(0, s.from + offset) + value + next[k].slice(s.to + offset);
        offset += value.length - (s.to - s.from);
      }
      m[k] = kept;
    }
    delete m.dynamic;
    display(null);
    const after = withMeta(next, m);
    requestId.current++;
    setStatus('ready');
    apply(form, after);
    remember({ before: form, after });
  }
  useEffect(() => {
    if (!open) return;
    const timer = setInterval(() => tick(new Date()), 15000);
    return () => clearInterval(timer);
  }, [open]);
  useLayoutEffect(() => {
    if (
      current.current &&
      !current.current.loadingLibrary &&
      current.current.source !== form &&
      latest.current !== form
    )
      current.current.cancel();
    latest.current = form;
    const focus = pending.current;
    pending.current = null;
    if (!focus || !open) return;
    const { field, from, to, only } = focus;
    const view = refs[field]?.current;
    if (view) {
      view.focus();
      if (!only) view.dispatch({ selection: { anchor: from, head: to }, scrollIntoView: true });
    } else {
      const input = document.querySelector('[data-field="' + field + '"]');
      input?.focus();
      if (!only) input?.setSelectionRange(from, to);
    }
  });
  function apply(source, next, focus) {
    for (const k of editors)
      if (refs[k].current) writeEditor(refs[k].current, next[k], readMeta(next)[k]);
    if (next.descricao !== source.descricao) onDescription();
    dirty.current = {};
    const activeField = visible.current && document.activeElement?.dataset.field;
    if (activeField) dirty.current[activeField] = next[activeField];
    pending.current = visible.current ? focus : null;
    setForm(next);
  }
  function revert() {
    if (form !== undo.after)
      return notify('Edição posterior preservada. Não é seguro desfazer.', 'warning');
    display(null);
    apply(form, undo.before);
    remember(null);
  }
  function initialize(source, type, origin) {
    remember(null);
    last.current = {};
    dirty.current = {};
    const active = session.current;
    if (!active) return;
    set(empty);
    tick(new Date());
    execute(origin === 'new' ? 'create' : 'load', null, source, type);
  }
  async function execute(trigger, key, source = form, type = editorType) {
    const active = session.current,
      marker = sessionMarker();
    if (!active || submitting.current) return;
    if (
      trigger === 'confirm' &&
      linked?.field !== key &&
      lib.version &&
      !lib.flows.some((x) => x.live?.trigger === 'confirm' && x.live.field === key)
    )
      return;
    const event = trigger + ':' + (key?.id || key);
    if (['shortcut', 'manual'].includes(trigger) && Date.now() - last.current[event] < 400) return;
    last.current = { [event]: Date.now() };
    const fresh = () =>
      active === session.current && marker === sessionMarker() && !submitting.current;
    const selections = {};
    for (const k of Object.keys(fields)) {
      const input = visible.current && document.querySelector('[data-field="' + k + '"]');
      selections[k] = input
        ? { from: input.selectionStart, to: input.selectionEnd }
        : refs[k]?.current?.state.selection.main;
    }
    const previous = current.current;
    if (previous?.source === source && previous.event === event && !previous.meter.signal.aborted)
      return;
    if (previous?.queued) return notify('Aguarde o cancelamento anterior.', 'warning');
    previous?.cancel();
    const id = ++requestId.current;
    const run = newRun(active, source, (info) => {
      if (id !== requestId.current) return;
      const owner = trigger === 'confirm' && linked?.field === key ? linked.flow : undefined;
      display({ ...info, trigger, flow: info.flow ?? (trigger === 'manual' ? key : owner) });
    });
    run.event = event;
    run.loadingLibrary = trigger === 'load' || trigger === 'create';
    run.done = new Promise((resolve) => {
      run.complete = resolve;
    });
    current.current = run;
    let state = 'completed',
      detail = '';
    run.show(
      previous ? 'queued' : 'io',
      previous ? 'Aguardando liberação' : 'Carregando automação',
    );
    setStatus('loading');
    try {
      if (previous) {
        run.queued = true;
        await previous.done;
        run.queued = false;
      }
      run.meter.check();
      const data = await run.begin(
        trigger,
        key,
        type,
        trigger === 'confirm' && linked?.field === key ? linked.flow : undefined,
      );
      run.bindings = data.bindings;
      if (!fresh() || id !== requestId.current) throw fault('cancelled', 'Edição preservada.');
      rememberFlowNames(data.flows, type);
      set(data);
      run.loadingLibrary = false;
      if (trigger !== 'load' && latest.current !== source)
        throw fault('cancelled', 'Edição preservada.');
      if (trigger === 'load') return;
      const flows = data.flows
        .map((x) => x.live)
        .filter(
          (f) =>
            f?.trigger === trigger &&
            ['both', type].includes(f.type) &&
            (trigger !== 'shortcut' || f.shortcut === key.id) &&
            (trigger !== 'manual' || f.id === key) &&
            (trigger !== 'confirm' || f.field === key),
        );
      const confirmed = trigger === 'confirm' && linked?.field === key ? key : null;
      if (confirmed) {
        const owner = data.flows.find((x) => x.live?.id === linked.flow)?.live;
        if (!owner || !['both', type].includes(owner.type))
          throw Error('Fluxo vinculado indisponível. Revise os vínculos.');
        if (!flows.includes(owner)) flows.push(owner);
      }
      if (trigger === 'manual' && !flows.length) throw Error('Automação indisponível.');
      const preset =
        trigger === 'shortcut'
          ? data.presets.find((p) => p.id === key.id && p.active && ['both', type].includes(p.type))
          : null;
      if (trigger === 'shortcut' && !preset) throw Error('Atalho indisponível. Atualize a lista.');
      const model = {
        tratativa:
          data.defaults[type === 'ticket' ? 'defaultTratativaTicket' : 'defaultTratativaPhone'] ||
          getDefaultTratativa(type),
        notes: '',
      };
      let start = source;
      if (trigger === 'create') {
        const m = readMeta(source);
        start = withMeta(source, {
          ...m,
          tratativa: binding(data, 'tratativa-' + type, source.tratativa),
        });
      } else if (!flows.length && !preset) return;
      run.meter.flow = flows[0]?.id;
      checkFlows(flows);
      if (flows.length) run.show('running', 'Validando automações');

      const plan = await executePlan(
        {
          confirmed,
          source: start,
          type,
          flows,
          lib: data,
          preset,
          model,
          selections,
        },
        run.meter,
        run,
      );
      if (JSON.stringify(plan.form) === JSON.stringify(source) && !plan.focus && !preset) return;
      if (latest.current !== source)
        throw fault('cancelled', 'O atendimento mudou. Edição preservada.');
      if (plan.overwrites.length && !visible.current) {
        throw fault('stale', 'Retorne ao atendimento para confirmar a substituição.');
      }
      if (plan.overwrites.length)
        await run.confirm('Substituir ' + plan.overwrites.map((k) => fields[k]).join(', ') + '?');
      await run.verify(true);
      if (!fresh() || latest.current !== source || id !== requestId.current)
        throw fault('cancelled', 'Edição preservada.');
      run.meter.check();
      const end = plan.form.descricao.length;
      run.source = plan.form;
      apply(
        source,
        plan.form,
        plan.focus || (preset ? { field: 'descricao', from: end, to: end } : null),
      );
      if (flows.length || (preset && source.descricao))
        remember({ after: plan.form, before: start, plain: !flows.length });
      if (plan.warnings.length) notify(plan.warnings[0].message, 'warning');
    } catch (e) {
      state =
        typeof e.code === 'string'
          ? e.code
          : /limite|excessiv|excede/i.test(e.message)
            ? 'limit'
            : 'failed';
      detail =
        e instanceof TypeError ||
        e instanceof SyntaxError ||
        !e.message ||
        e.message.length > 240 ||
        /[\r\n]|stack trace|prisma|https?:|postgres|token|[A-Z]:\\/i.test(e.message)
          ? 'Erro ao processar a automação.'
          : e.message;
      if (
        trigger === 'confirm' &&
        linked?.field === key &&
        latest.current === source &&
        fresh() &&
        id === requestId.current
      ) {
        setForm(
          withMeta(source, {
            ...readMeta(source),
            dynamic: { ...linked, source: null, values: [] },
          }),
        );
        remember(null);
      }
      if (visible.current && fresh() && id === requestId.current && ['timeout','limit','paused','contract','blocked'].includes(state)) {
        notify(detail || 'Confira os detalhes em Automações.', 'warning');
      }
      if (state === 'blocked') run.show(state, detail, { key: e.key });
      if (
        ['paused', 'contract', 'frequency', 'duplicate'].includes(state) ||
        state === 'cancelled' ||
        state === 'stale' ||
        state === 'limit' ||
        state === 'timeout' ||
        state === 'blocked'
      )
        return;
      if (fresh() && id === requestId.current) {
        notify(detail || 'Falha na automação. Edição preservada.', 'warning');
      }
    } finally {
      try {
        await run.finish(state, detail);
      } finally {
        run.complete();
        if (current.current === run) current.current = null;
        if (id === requestId.current)
          setStatus(['completed', 'cancelled'].includes(state) ? 'ready' : 'failed');
      }
    }
  }
  function events(k) {
    return {
      'data-field': k,
      onFocus: () => {
        dirty.current[k] = form[k];
      },
      onBlur: () => {
        if (Object.hasOwn(dirty.current, k) && form[k] !== dirty.current[k]) execute('confirm', k);
        delete dirty.current[k];
      },
    };
  }
  function currentValues() {
    if (meta.snapshot) return meta.snapshot.values;
    if (linked && status === 'loading') throw Error('Aguarde o recálculo dos vínculos.');
    if (stale) throw Error('Confirme a alteração ou desvincule o resultado antes de continuar.');
    if (
      !lib.version &&
      editors.some((k) =>
        meta[k]?.some(
          (s) => !['cliente', 'ticket', 'cnpj', 'data', 'hora', 'usuario'].includes(s.id),
        ),
      )
    )
      throw Error('Aguarde as variáveis antes de copiar ou finalizar.');
    return valuesFor(form, meta, lib.vars, new Date());
  }
  let values = {};
  try {
    if (meta.version) values = valuesFor(form, meta, lib.vars, now);
  } catch {
    values = null;
  }
  function output(k) {
    try {
      return meta.snapshot?.[k] ?? resolve(form[k], meta[k], currentValues());
    } catch {
      return '';
    }
  }
  return {
    stale,
    progress,
    cancel,
    clearProgress: () => display(null),
    detach,
    currentValues,
    status,
    lib,
    execute,
    initialize,
    events,
    meta,
    values: values || {},
    output,
    undo: undo?.after === form ? undo : null,
    revert,
  };
}
