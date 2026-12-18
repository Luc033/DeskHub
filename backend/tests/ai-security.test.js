const test = require('node:test');
const assert = require('node:assert/strict');
const {randomBytes, randomUUID} = require('node:crypto');

test('IA exige autorização, filtra dados e compartilha chamadas idênticas em andamento', async t => {
  const path = require.resolve('../src/lib/prisma');
  const original = require.cache[path];
  require.cache[path] = {exports:{aiSetting:{findUnique:async()=>({...config})}}};
  t.after(()=>{if(original) require.cache[path]=original; else delete require.cache[path];});
  const {seal} = require('../src/lib/aiKeys');
  const {categorize} = require('../src/controllers/AiController');
  const env = {...process.env};
  t.after(() => {
    for (const key of ['ALLOW_EXTERNAL_AI','ENCRYPTION_KEY']) {
      if (env[key] === undefined) delete process.env[key];
      else process.env[key] = env[key];
    }
  });
  process.env.ENCRYPTION_KEY = randomBytes(32).toString('hex');
  const config = Object.fromEntries(['apiKey','openaiKey','groqKey'].map(k=>[k,seal(k,randomUUID())]));
  const requests = [];
  t.mock.method(globalThis,'fetch',async (input,init)=>{
    const url = new URL(input.url || input);
    const body = init?.body ?? await input.text();
    requests.push({host:url.hostname,body});
    await new Promise(resolve=>setTimeout(resolve,10));
    if (url.hostname !== 'api.groq.com') return Response.json({error:{message:'offline'}},{status:503});
    return Response.json({choices:[{message:{content:'Fiscal'}}]});
  });
  const call = text => categorize({userId:'test',body:{text,notes:'private-notes'}},{
    status(){return this;}, json(value){return value;}
  });
  const text = 'Emissão fiscal contato@example.invalid 123.456.789-01';
  process.env.ALLOW_EXTERNAL_AI='false';
  await call(text);
  process.env.ALLOW_EXTERNAL_AI='true';
  await call('<NFe>synthetic</NFe>');
  await call('senha de teste');
  assert.equal(requests.length,0);
  const results = await Promise.all([call(text),call(text)]);
  assert.deepEqual(results.map(r=>r.category),['Fiscal','Fiscal']);
  assert.deepEqual(requests.map(r=>r.host),['generativelanguage.googleapis.com','api.openai.com','api.groq.com']);
  for (const {body} of requests) {
    assert.doesNotMatch(body,/example\.invalid|123\.456|private-notes/);
    assert.match(body,/privado/);
  }
});
