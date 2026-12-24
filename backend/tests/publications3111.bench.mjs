// Run with a disposable migrated database only. Exercises the actual update/finalize handlers.
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import db from '../src/lib/prisma.js';
import controller from '../src/controllers/AttendanceController.js';
import { contextFor, snapshot, withMeta, prepare } from '../../frontend/src/automation/run.js';
import { link } from '../../frontend/src/automation/engine.js';

const url = new URL(process.env.DATABASE_URL);
assert.equal(url.host, '127.0.0.1:55441');
assert.equal(url.pathname, '/publications_test');
const userId = randomUUID();
const times = {};
let reads = 0;
db.$use(async (params, next) => {
  if (params.model === 'AutomationStudio' && params.action === 'findUnique') reads++;
  return next(params);
});
const vars = Array.from({ length: 50 }, (_, i) => ({
  id: 'v' + i, name: 'v' + i, kind: 'slot', label: 'Valor ' + i,
}));
async function measure(name, fn) {
  const start = performance.now();
  const result = await fn();
  (times[name] ??= []).push(performance.now() - start);
  return result;
}
const meta = contextFor('QA');
const source = withMeta({ tratativa: '', notes: '', descricao: '' }, meta);
for (const count of [1, 50]) {
  const nodes = vars.map((v, i) => ({
    id: 'n' + i, name: 'valor' + i, kind: 'assign', slot: vars[i % count].id,
    parts: [{ kind: 'text', text: String(i) }], next: i === 49 ? 'end' : 'n' + (i+1),
  }));
  const flow = { id: 'f', name: 'QA', trigger: 'manual', type: 'both', order: 1, first: 'n0', nodes };
  for (let i = 0; i < 30; ++i) {
    const plan = await measure('50 blocos / ' + count, () =>
      prepare({ source, lib: { vars, hub: [], presets: [] }, flows: [flow], type: 'phone' }));
    const output = JSON.parse(plan.form.automationMeta).dynamic.values;
    assert.equal(output.length, count);
    assert.equal(output.at(-1).text, '49');
  }
}
try {
  await db.user.create({ data: { id: userId, email: userId+'@example.invalid', password: '!', name: 'QA' } });
  await db.automationStudio.create({ data: { userId, configuration: { vars } } });
  for (const linked of [false, true]) {
    const token = link(vars[0]).token;
    const values = vars.map((v, i) => ({
      id: v.id, text: i ? (linked ? token : 'x'.repeat(token.length)).repeat(20) : 'A',
      spans: linked && i ? Array.from({length:20}, (_, j) => link(vars[0], j*token.length)) : [],
    }));
    const form = withMeta({tratativa:link(vars[1]).token, notes:''}, {
      ...meta, tratativa:[link(vars[1],0)], dynamic:{ flow:'f',values },
    });
    const final = snapshot(form, { v1: linked ? 'A'.repeat(20) : values[1].text });
    reads = 0;
    for (let i=0; i<25; i++) {
      const { id } = await db.attendance.create({ data:{ userId,type:'phone' } });
      for (const action of ['update','finalize']) {
        const row = await measure(action + ' links=' + linked, () =>
          controller[action]({userId,params:{id},body:action === 'update' ? form : final},
            { json: data => data, sendStatus: status => assert.fail(String(status)) }));
        assert.equal(row.status, action === 'update' ? 'in_progress' : 'finalized');
      }
    }
    assert.equal(reads, linked ? 50 : 0);
    console.log({linked,reads});
  }
  for (const [name, samples] of Object.entries(times)) {
    samples.sort((a,b)=>a-b);
    console.log(name, {n:samples.length, p50:samples[Math.floor(samples.length/2)], p95:samples[Math.ceil(samples.length*.95)-1]});
  }
  console.log(process.memoryUsage());
} finally {
  await db.attendance.deleteMany({where:{userId}});
  await db.user.deleteMany({where:{id:userId}});
  await db.$disconnect();
}
