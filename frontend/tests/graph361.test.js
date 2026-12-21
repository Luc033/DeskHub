import test from 'node:test';
import assert from 'node:assert/strict';
import { moveLinear, without, safeTarget } from '../src/automation/graph.js';
test('sequência lógica independe da posição da lista e preserva ramos', () => {
  const f = {
    first: 'c',
    nodes: [
      { id: 'b', kind: 'action', next: 'end' },
      { id: 'c', kind: 'if', next: 'a', no: 'end' },
      { id: 'a', kind: 'action', next: 'b' },
    ],
  };
  const next = moveLinear(f, 'a', 1);
  assert.equal(next.nodes[1].next, 'b');
  assert.equal(next.nodes[1].no, 'end');
  assert.equal(moveLinear(f, 'a', -1), null);
  assert.equal(safeTarget(f, 'b', 'c'), false);
  assert.equal(without(f, 'c', 'end').nodes.length, 2);
  assert.equal(without(f, 'c', 'a').first, 'a');
  assert.deepEqual(moveLinear(next, 'a', -1), f);
});
