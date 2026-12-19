const test = require('node:test');
const assert = require('node:assert/strict');
const {summarize} = require('../src/lib/operations');
test('Diagnóstico não expõe dados extras e identifica relatório antigo ou inválido', () => {
  const now = Date.now();
  const iso = new Date(now).toISOString();
  const input = {checked:iso,latest:iso,restored:null,backup:'ok',storage:'warning',docker:'unknown',tls:'ok'};
  assert.deepEqual(summarize({...input,extra:'private'},now),{...input,stale:false});
  const old = summarize(input,now+27*3600000);
  assert.equal(old.stale,true);
  assert.equal(old.backup,'late');
  assert.equal(summarize({...input,checked:'invalid'}),null);
  assert.equal(summarize({...input,tls:'other'}),null);
  assert.equal(summarize({...input,latest:null}).backup,'missing');
});
