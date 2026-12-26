import test from 'node:test';
import assert from 'node:assert/strict';
import { sessionIndex } from '../src/features/nfe/individual/search.js';
import { engine, terms, norm } from '../src/features/nfe/individual/terms.js';

const field = (value, id) => ({
  tag: 'vBC',
  title: 'Base de cálculo',
  value,
  node: { index: 0, id },
  group: 'ICMS',
});
const data = {
  items: [{ n: '01' }],
  *blocks() {
    yield [field('0.00', 'x'), field('1.20', 'y'), field('0.00', 'z')];
  },
};
test('busca preserva homônimos, ocorrências, acentos e escala', () => {
  const run = engine();
  run({
    type: 'append',
    rows: [...data.blocks()][0].map((f) => [f.title, f.tag, f.value, f.node.id, f.group, '01']),
  });
  assert.deepEqual([...run({ query: '0,00' })], [0, 2]);
  assert.deepEqual([...run({ query: norm('CÁLCULO') })], [0, 1, 2]);
  assert.ok(terms(['x', 'vBC', '1.20', 'a', 'ICMS', '01']).includes('1,20'));
});
test('descarta respostas antigas, sessão alheia e mensagens após encerramento', async () => {
  const results = [],
    messages = [];
  let terminated = false;
  const fake = {
    postMessage(msg) {
      messages.push(msg);
      if (msg.type === 'ready') ready(msg);
    },
    terminate() {
      terminated = true;
    },
  };
  let ready;
  const done = new Promise((resolve) => {
    ready = resolve;
  });
  const session = sessionIndex(
    data,
    (r) => results.push(r),
    () => fake,
  );
  const emit = (data) => fake.onmessage({ data });
  emit(await done);
  session.search('x');
  session.search('y');
  emit({ ...messages.at(-1), hits: [1] });
  emit({ ...messages.at(-2), hits: [0] });
  emit({ ...messages.at(-1), session: -1, hits: [0] });
  session.close();
  emit({ ...messages.at(-1), hits: [2] });
  assert.equal(terminated, true);
  assert.equal(results.length, 2);
  assert.equal(results.at(-1).hits[0].node.id, 'y');
});
for (const kind of ['bloqueado', 'falha assíncrona', 'falha no envio']) {
  test('pesquisa completa sem Worker - ' + kind, async () => {
    let finish;
    const result = new Promise((resolve) => {
      finish = resolve;
    });
    const session = sessionIndex(
      data,
      (msg) => {
        if (msg.query) finish(msg);
      },
      () => {
        if (kind === 'bloqueado') throw Error();
        return {
          terminate() {},
          postMessage() {
            if (kind === 'falha no envio') throw Error();
            queueMicrotask(() => this.onerror({ preventDefault() {} }));
          },
        };
      },
    );
    session.search('0.00');
    assert.equal((await result).hits.length, 2);
    session.close();
  });
}
test('encerramento cancela blocos não iniciados', async () => {
  const seen = [];
  const s = sessionIndex(
    data,
    () => assert.fail(),
    () => ({
      terminate() {},
      postMessage(msg) {
        seen.push(msg);
      },
    }),
  );
  s.close();
  await new Promise((resolve) => setTimeout(resolve, 10));
  assert.deepEqual(seen, []);
});
