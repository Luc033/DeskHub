import { readMeta, simulate } from './run.js';

export async function simulateScenario(input, signal) {
  const first = await simulate(input, signal);
  const gate = readMeta(first.form).dynamic;
  if (!gate?.field) return first;

  // O atalho pode ter substituído a descrição pelo modelo antes da confirmação.
  const value = input.source.confirmed || input.source[gate.field];
  if (!value) return first;
  const flow = input.flows.find((f) => f.id === gate.flow);
  const { lib, now, model, type } = input;
  const confirmedTrace = first.trace.map((t) =>
    t.node === gate.entry && t.flowId === gate.flow
      ? { ...t, result: 'Alteração confirmada', output: value }
      : t,
  );
  const second = await simulate(
    {
      source: { ...first.form, [gate.field]: value },
      confirmed: gate.field,
      flows: [flow],
      lib,
      now,
      model,
      type,
    },
    signal,
  ).catch((error) => {
    if (signal?.aborted) throw error;
    error.trace = [...confirmedTrace, ...(error.trace || [])];
    throw error;
  });
  return {
    ...second,
    usage: {
      steps: first.usage.steps + second.usage.steps,
      wait: first.usage.wait + second.usage.wait,
      bytes: first.usage.bytes + second.usage.bytes,
    },
    trace: [...confirmedTrace, ...second.trace],
    warnings: [...first.warnings, ...second.warnings],
    focus: second.focus ?? first.focus,
    overwrites: [...new Set([...first.overwrites, ...second.overwrites])],
  };
}
