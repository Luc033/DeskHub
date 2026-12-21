// Only a disposable loopback database may be used by the child processes.
const assert = require('node:assert/strict');
const { randomUUID } = require('node:crypto');
const { once } = require('node:events');
const { fork } = require('node:child_process');
const dbUrl = new URL(process.env.DATABASE_URL);
assert.equal(dbUrl.host,'127.0.0.1:5432');
assert.equal(dbUrl.pathname,'/deskhub_test');
if (process.argv[2] === 'qa-api') {
  const express = require('express');
  const app = express().use(express.json()).use('/api',require('../src/routers/routes'));
  const server = app.listen(0,'127.0.0.1',()=>process.send(server.address().port));
  process.on('disconnect',()=>process.exit(0));
} else require('node:test')('Reinício invalida o token e preserva a sessão e os dados', async t=>{
  process.env.JWT_SECRET = randomUUID();
  const db = require('../src/lib/prisma');
  const userId = randomUUID();
  let child;
  async function stop() {
    if (!child || child.exitCode !== null) return;
    const exited = once(child,'exit');
    child.kill();
    await exited;
    child = null;
  }
  t.after(async()=>{
    await stop();
    await db.attendance.deleteMany({where:{userId}});
    await db.user.deleteMany({where:{id:userId}});
    await db.$disconnect();
  });
  await db.user.create({data:{id:userId,email:userId+'@example.invalid',name:'QA',password:'!'}});
  const {id} = await db.attendance.create({data:{type:'phone',userId}});
  const auth = await require('../src/lib/sessions').issue(userId);
  const call = async (action,extra={},protocol='2')=>{
    const res = await fetch(origin+'/api/studio/runtime/'+action,{
      method:'POST',headers:{...require('./browserSession').headers(auth),'Content-Type':'application/json','X-DeskHub-Runtime':protocol},
      body: JSON.stringify({id,type:'phone',trigger:'manual',key:'',eventId:randomUUID(),...extra})
    });
    return {status:res.status,...await res.json()};
  };
  async function boot() {
    child = fork(__filename,['qa-api'],{execArgv:[]});
    const [port] = await once(child,'message');
    return 'http://127.0.0.1:'+port;
  }
  let origin = await boot();
  assert.equal((await call('start',{},'1')).code,'contract');
  const {token} = await call('start');
  assert.ok(token);
  await stop();
  origin = await boot();
  assert.equal((await call('verify',{token,commit:true})).code,'stale');
  assert.equal((await call('lookup',{token,kind:'Mensagem',command:'teste'})).code,'stale');
  assert.equal((await call('start')).status,200);
  assert.equal(await db.attendance.count({where:{userId,status:'in_progress'}}),1);
});
