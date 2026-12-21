import { Budget, pause } from '../src/automation/budget.js';
import { getEventListeners } from 'node:events';
// Synthetic local baseline. Run with node --expose-gc tests/automation-budget.bench.mjs
import assert from 'node:assert/strict';
import { prepare, contextFor, withMeta } from '../src/automation/run.js';
import { validate } from '../src/automation/engine.js';
const source = withMeta(
  { clientName: '', descricao: '', ticket: '', cnpj: '', notes: '', tratativa: '' },
  contextFor('QA'),
);
for (const [size, chars, hubSize] of [
  [10, 16, 0],
  [25, 16, 0],
  [50, 16, 0],
  [100, 16, 0],
  [50, 1700, 0],
  [50, 16, 1000],
  [50, 3000, 0],
]) {
  const lib = {
    vars: [],
    presets: [],
    hub: Array.from({ length: hubSize }, (_, i) => ({
      id: String(i),
      kind: 'Mensagem',
      command: 'item' + i,
      text: 'Resposta',
    })),
  };
  const nodes = Array.from({ length: size }, (_, i) => ({
    id: 'n' + i,
    name: 'saida' + i,
    next: i === size - 1 ? 'end' : 'n' + (i + 1),
    ...(hubSize
      ? { kind: 'lookup', entity: 'Mensagem', parts: [{ kind: 'text', text: 'item999' }] }
      : {
          kind: 'transform',
          method: 'upper',
          parts: [
            i ? { kind: 'output', ref: 'n' + (i - 1) } : { kind: 'text', text: 'a'.repeat(chars) },
          ],
        }),
  }));
  const flow = {
    id: 'f',
    name: 'QA',
    type: 'both',
    trigger: 'manual',
    order: 0,
    first: 'n0',
    nodes,
  };
  const issues = validate(flow, lib);
  if (size === 100) {
    assert.match(issues[0].message, /50/);
    console.log('100 rejected', issues[0].message);
    continue;
  }
  assert.deepEqual(issues, []);
  const run = () => prepare({ source, type: 'phone', flows: [flow], lib });
  if (chars === 3000) {
    assert.throws(run, /Limite de resultados/);
    console.log('3000 rejected');
    continue;
  }
  assert.equal(run().trace.length, size);
  for (let i = 0; i < 5; i++) run();
  global.gc?.();
  const before = process.memoryUsage().heapUsed,
    cpu = process.cpuUsage(),
    times = [];
  for (let i = 0; i < 40; i++) {
    const start = performance.now();
    run();
    times.push(performance.now() - start);
  }
  const used = process.cpuUsage(cpu);
  const heapDelta = process.memoryUsage().heapUsed - before;
  times.sort((a, b) => a - b);
  console.log({
    size,
    chars,
    hubSize,
    p50: times[19],
    p95: times[37],
    max: times[39],
    cpuMs: (used.user + used.system) / 1000,
    heapDelta,
  });
  if (global.gc && process.env.QA_SOAK) {
    const batches = [];
    for (let pass=0; pass<8; pass++) {
      global.gc();
      const initial = process.memoryUsage().heapUsed;
      let peak = initial;
      for (let i=0;i<100;i++) {
        run();
        peak = Math.max(peak, process.memoryUsage().heapUsed);
      }
      await new Promise(resolve => setImmediate(resolve));
      global.gc();
      batches.push({ peak:peak-initial, retained:process.memoryUsage().heapUsed });
    }
    console.log('soak',size,chars,hubSize,JSON.stringify(batches));
  }
}

if (global.gc) {
  const snapshots = [];
  const timers = () => process.getActiveResourcesInfo().filter((r) => r === 'Timeout').length;
  const initial = timers();
  for (let pass = 0; pass < 6; pass++) {
    for (let i = 0; i < 500; i++) {
      const c = new AbortController(),
        b = new Budget({ signal: c.signal });
      b.charge('é'.repeat(10000));
      const p = pause(60000, c.signal);
      c.abort();
      await p.catch(() => {});
      assert.equal(getEventListeners(c.signal, 'abort').length, 0);
    }
    await new Promise((resolve) => setImmediate(resolve));
    global.gc();
    snapshots.push(process.memoryUsage().heapUsed);
  }
  console.log({ snapshots, remainingTimers: timers() - initial });
}
