import test from 'node:test';
import assert from 'node:assert/strict';
import { summarize, topCosts, sumSamples } from '../src/automation/healthMetrics.js';

test('Diagnóstico distingue a ausência de medições de um zero medido', () => {
  assert.equal(summarize([]), null);
  assert.equal(sumSamples([], 'sqlMs'), null);
  assert.equal(sumSamples([{}], 'sqlMs'), null);
  assert.equal(sumSamples([{ sqlMs: 0 }], 'sqlMs'), 0);
  assert.equal(summarize([{ ms: 0 }]).p95, 0);
  assert.equal(summarize([{ state: 'cancelled' }]).mean, null);
});

test('Percentil, tempos e ocorrências separados para cada amostra', () => {
  const rows = Array.from({ length: 20 }, (_, i) => ({
    elapsed: i + 1,
    state: ['failed', 'timeout', 'limit', 'cancelled'][i] || 'completed',
  }));
  assert.deepEqual(summarize(rows), {
    total: 20,
    mean: 10.5,
    p95: 19,
    max: 20,
    failed: 1,
    timeout: 1,
    limit: 1,
    cancelled: 1,
  });
  assert.equal(summarize([{ ms: 12, state: 'cancelled' }]).failed, 0);
  assert.equal(sumSamples([{ queries: 2 }, { queries: 5 }], 'queries'), 7);
});

test('Tempo ativo acumula o custo por fluxo sem usar a latência total da execução', () => {
  assert.deepEqual(
    topCosts([
      {
        elapsed: 200,
        costs: [
          ['x', 5],
          ['y', 7],
        ],
      },
      { elapsed: 25, costs: [['x', 4]] },
    ]),
    [
      ['x', 9],
      ['y', 7],
    ],
  );
  assert.deepEqual(topCosts([]), []);
});
