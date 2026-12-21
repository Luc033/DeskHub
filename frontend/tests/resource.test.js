import { Buffer } from 'node:buffer';
import process from 'node:process';
import test from 'node:test';
import assert from 'node:assert/strict';
import { getEventListeners } from 'node:events';
import fc from 'fast-check';
import { Budget, pause } from '../src/automation/budget.js';
import { limits } from '../src/automation/engine.js';
import { prepare, executePlan, contextFor, withMeta } from '../src/automation/run.js';
const source = withMeta({ notes: '', tratativa: '', descricao: 'original' }, contextFor('QA'));
const chain = (size, j) => ({
  id: 'f' + j,
  name: 'Teste',
  type: 'both',
  trigger: 'manual',
  first: 'n0',
  order: j,
  nodes: Array.from({ length: size }, (_, i) => ({
    id: 'n' + i,
    name: 'out' + i,
    kind: 'transform',
    method: 'upper',
    parts: [i ? { kind: 'output', ref: 'n' + (i - 1) } : { kind: 'field', ref: 'descricao' }],
    next: i < size - 1 ? 'n' + (i + 1) : 'end',
  })),
});
const input = (flows) => ({ flows, lib: { vars: [], hub: [] }, type: 'phone', source });
test('limites cumulativos, ciclos e integridade', () => {
  const f = chain(50, 1);
  assert.equal(prepare(input([f, chain(50, 2)])).usage.steps, 100);
  assert.throws(() => prepare(input([f, chain(50, 2), chain(1, 3)])), /cumulativo/);
  f.nodes.at(-1).next = 'n0';
  assert.throws(() => prepare(input([f])), /Ciclo/);
  assert.equal(source.descricao, 'original');
});
test('orçamento em UTF-8 e prazo compartilhado', () => {
  fc.assert(
    fc.property(fc.array(fc.constantFrom('🧩', 'a', 'é', '界'), { maxLength: 100 }), (pieces) => {
      const b = new Budget();
      b.charge(...pieces);
      assert.equal(b.bytes, Buffer.byteLength(pieces.join('')));
    }),
  );
  let time = 0;
  const b = new Budget({ clock: () => time });
  b.charge('🧩'.repeat(limits.bytes / 4));
  assert.throws(() => b.charge('a'), /dados/);
  time = limits.active;
  assert.throws(() => b.check(), /Tempo/);
});
test('cancelamento remove ouvintes e timers, resposta tardia não avança', async () => {
  const before = process.getActiveResourcesInfo().filter((x) => x === 'Timeout').length;
  for (let i = 0; i < 100; i++) {
    const c = new AbortController(),
      p = pause(60000, c.signal);
    c.abort();
    await assert.rejects(p);
    assert.equal(getEventListeners(c.signal, 'abort').length, 0);
  }
  assert.equal(process.getActiveResourcesInfo().filter((x) => x === 'Timeout').length, before);
  const flow = chain(2, 0);
  Object.assign(flow.nodes[0], { kind: 'lookup', entity: 'Mensagem' });
  const c = new AbortController(),
    b = new Budget({ remote: true, signal: c.signal });
  await assert.rejects(
    executePlan(input([flow]), b, {
      lookup: async () => {
        c.abort();
        return { item: { text: 'tarde' } };
      },
    }),
    /abort/i,
  );
  assert.equal(b.steps, 1);
});

import { delayMs } from '../src/automation/engine.js';
import { newRun, checkFlows, resumeFlow } from '../src/automation/runtime.js';
const timed = (...durations) =>
  input([
    {
      ...chain(1, 0),
      nodes: durations.map((duration, i) => ({
        id: 'n' + i,
        kind: 'delay',
        duration,
        unit: 's',
        parts: [],
        next: i === durations.length - 1 ? 'end' : 'n' + (i + 1),
      })),
    },
  ]);
test('relógio virtual, unidades e limite de parede', () => {
  for (const [duration, unit, ms] of [
    [1, 'ms', 1],
    [0.001, 's', 1],
    [1, 'min', 60000],
    [0, 'ms', 0],
    [1.1, 'ms', 0],
    [61, 's', 0],
    [1, 'h', 0],
    ['1', 's', 0],
  ])
    assert.equal(delayMs({ duration, unit }), ms);
  assert.equal(prepare(timed(60, 59)).usage.wait, 119000);
  assert.throws(() => prepare(timed(60, 60)), /Tempo/);
  assert.throws(() => prepare(timed(61)), /milissegundos/);
});
test('cancelamento e retomada após suspensão não autorizam o próximo nó', async () => {
  let now = 0;
  const c = new AbortController();
  const b = new Budget({ clock: () => now, signal: c.signal });
  await assert.rejects(
    executePlan(timed(0.001, 1), b, {
      show() {
        now = 121000;
      },
      verify() {
        assert.fail();
      },
    }),
    /Tempo/,
  );
  assert.equal(b.steps, 1);
  const second = new Budget({ signal: c.signal });
  const run = executePlan(timed(60), second, {
    show() {},
    verify() {
      assert.fail();
    },
  });
  await new Promise((r) => setTimeout(r, 10));
  c.abort();
  await assert.rejects(run, /abort/i);
  assert.equal(getEventListeners(c.signal, 'abort').length, 0);
});
test('contenção local por fluxo, cancelamento e reativação', async () => {
  const flow = { id: 'qa' };
  let key;
  for (const state of ['cancelled', 'failed', 'timeout', 'limit', 'timeout']) {
    checkFlows([flow]);
    const run = newRun({ identity: () => ({}) }, {}, (p) => {
      key = p.key;
    });
    run.meter.flow = flow.id;
    await run.finish(state);
  }
  assert.throws(() => checkFlows([flow]), /Pausada/);
  resumeFlow(key);
  checkFlows([flow]);
});

import { setSession } from '../src/lib/api.js';
import { simulate } from '../src/automation/run.js';
test('troca de sessão interrompe a requisição e desmonta os listeners', async (t) => {
  const original = globalThis.window;
  const win = new EventTarget();
  globalThis.window = win;
  t.after(() => {
    globalThis.window = original;
    setSession('');
  });
  setSession('qa');
  let started;
  const pending = new Promise((resolve) => {
    started = resolve;
  });
  t.mock.method(
    globalThis,
    'fetch',
    (_url, options) =>
      new Promise((resolve, reject) => {
        started(options.signal);
        options.signal.addEventListener('abort', () => reject(options.signal.reason), {
          once: true,
        });
      }),
  );
  const run = newRun({ identity: () => ({}), settled: () => Promise.resolve() }, {}, () => {});
  const request = run.begin('manual', 'id', 'phone');
  const signal = await pending;
  setSession('');
  await assert.rejects(request, /cancelada/);
  assert.equal(signal.aborted, true);
  await run.finish('cancelled');
  for (const name of ['deskhub:session', 'pagehide'])
    assert.equal(getEventListeners(win, name).length, 0);
});
test('cancelar a espera da automação não interrompe a gravação', async () => {
  let saved = false,
    release;
  const autosave = new Promise((resolve) => {
    release = () => {
      saved = true;
      resolve();
    };
  });
  const run = newRun({ identity: () => ({}), settled: () => autosave }, {}, () => {});
  const waiting = run.settle();
  run.cancel();
  await assert.rejects(waiting, /cancelada/);
  assert.equal(saved, false);
  release();
  await autosave;
  assert.equal(saved, true);
  await run.finish('cancelled');
});
test('simulador assíncrono respeita o mesmo prazo com relógio virtual', async () => {
  const result = await simulate(timed(59, 59));
  assert.equal(result.usage.wait, 118000);
  assert.equal(result.usage.steps, 2);
  await assert.rejects(simulate(timed(60, 60)), /Tempo/);
});
