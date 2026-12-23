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
  const second = await simulate({
    source: { ...first.form, [gate.field]: value },
    confirmed: gate.field,
    flows: [flow],
    lib, now, model, type,
  }, signal);
  return {
    ...second,
    usage: {
      steps: first.usage.steps + second.usage.steps,
      wait: first.usage.wait + second.usage.wait,
      bytes: first.usage.bytes + second.usage.bytes,
    },
    trace: [
      ...first.trace.map((t) => t.node === gate.entry && t.flowId === gate.flow
        ? { ...t, result: 'Alteração confirmada', output: value } : t),
      ...second.trace,
    ],
    warnings: [...first.warnings, ...second.warnings],
    focus: second.focus ?? first.focus,
    overwrites: [...new Set([...first.overwrites, ...second.overwrites])],
  };
}
