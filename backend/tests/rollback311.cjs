// Synthetic database only. Use the same disposable PostgreSQL across all four steps.
const assert = require('node:assert/strict');
const { once } = require('node:events');
const express = require('express');
const url = new URL(process.env.DATABASE_URL);
assert.equal(url.host, '127.0.0.1:5432');
assert.equal(url.pathname, '/rollback311_test');
const db = require('./src/lib/prisma');
async function run(step) {
  const id = 'synthetic-owner';
  const config = {name:'Modelo 311',scope:'item',grouped:false,groups:[],columns:['numero'],
    metrics:[],statuses:['AUTORIZADA'],logic:'AND',filters:[]};
  if (step === 'seed') await db.user.create({data:{id,name:'QA',email:'qa@example.invalid',password:'!',defaultTratativaPhone:'Modelo anterior'}});
  const user = await db.user.findUniqueOrThrow({where:{id}});
  assert.equal(user.defaultTratativaPhone,'Modelo anterior');
  const modern = ['upgrade','reopen'].includes(step);
  const app = express().use(express.json()).use((req,res,next)=>{req.userId=id;req.userRole='user';next()});
  app.use('/resources',require('./src/routers/resources'));
  if (modern) app.use('/fiscal',require('./src/routers/fiscal'));
  const server = app.listen(0,'127.0.0.1');
  await once(server,'listening');
  try {
    const base = 'http://127.0.0.1:'+server.address().port;
    const catalog = await fetch(base+'/resources/catalog');
    assert.equal(catalog.status,200);
    const list=await catalog.json();
    assert.equal(list.length,step==='rollback'?1:0);
    if (step==='upgrade') {
      const response = await fetch(base+'/fiscal/models',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({config})});
      assert.equal(response.status,201);
    }
    if (modern) {
      const models = await (await fetch(base+'/fiscal/models')).json();
      assert.deepEqual(models.items.map(x=>x.config),[config]);
    }
    const packages=await db.resourcePackage.findMany({where:{ownerId:id}});
    assert.deepEqual(packages.map(x=>x.manifest.config),step==='seed'?[]:[config]);
    console.log(step,'OK',packages.length);
  } finally { server.close(); }
}
run(process.argv[2]).catch(e=>{console.error(e.code||e.name);process.exitCode=1}).finally(()=>db.$disconnect());
