const test = require('node:test');
const assert = require('node:assert/strict');
const { randomUUID, randomBytes } = require('node:crypto');
const url = new URL(process.env.DATABASE_URL);
assert.equal(url.hostname,'127.0.0.1');
assert.equal(url.pathname,'/deskhub_test');
process.env.JWT_SECRET=randomUUID();
process.env.ENCRYPTION_KEY=randomBytes(32).toString('hex');
process.env.ALLOW_SELF_REGISTRATION='false';
const db=require('../src/lib/prisma');
const passwords=require('../src/lib/password');
const keys=require('../src/lib/aiKeys');
const express=require('express');

test('Configuração, credenciais e campos privados',()=>{
  const validate=require('../src/config/security').validateSecurityConfig;
  const original=process.env.DATABASE_URL;
  process.env.DATABASE_URL='postgresql://qa:'+randomUUID()+'@127.0.0.1/deskhub_test';
  try {
    validate();
    for (const name of ['JWT_SECRET','DATABASE_URL','ENCRYPTION_KEY']) {
      const saved=process.env[name];
      delete process.env[name];
      assert.throws(validate);
      process.env[name]='example';
      assert.throws(validate);
      process.env[name]=saved;
    }
  } finally {process.env.DATABASE_URL=original;}
  assert.equal(passwords.valid('á'.repeat(37)),false);
  const value=randomUUID();
  const row=keys.convert({apiKey:value,openaiKey:value,groqKey:value});
  assert.deepEqual(keys.convert(row),{});
  assert.notEqual(row.apiKey,row.groqKey);
  assert.throws(()=>keys.seal('apiKey',row.apiKey));
  assert.throws(()=>keys.open('groqKey',row.apiKey));
  assert.equal(keys.open('apiKey',row.apiKey),value);
  const key=process.env.ENCRYPTION_KEY;
  process.env.ENCRYPTION_KEY=randomBytes(32).toString('hex');
  assert.throws(()=>keys.convert(row));
  process.env.ENCRYPTION_KEY=key;
  assert.deepEqual(require('../src/utils/logger').sanitize({password:value,cause:{token:value,status:401}}),
    {cause:{status:401}});
});

test('Sessões persistentes, privilégios atuais e isolamento',async t=>{
  const app=express().use(express.json()).use(require('../src/routers/routes'));
  const server=app.listen(0,'127.0.0.1');
  await require('events').once(server,'listening');
  const [a,b]=[randomUUID(),randomUUID()];
  const password=randomUUID();
  const digest=await passwords.hash(password);
  const where={userId:{in:[a,b]}};
  t.after(async()=>{
    server.close();
    for(const model of ['link','quickLink','note','shortcut','message','alert']) await db[model].deleteMany({where});
    await db.user.deleteMany({where:{id:where.userId}});
    await db.$disconnect();
  });
  await db.user.createMany({data:[a,b].map(id=>({id,email:id+'@example.invalid',name:id,password:digest,role:id===a?'admin':'user'}))});
  async function api(route,token,method='GET',body,status=200) {
    const r=await fetch('http://127.0.0.1:'+server.address().port+'/'+route,{
      method,headers:{...require('./browserSession').headers(token),'Content-Type':'application/json'},body:JSON.stringify(body)
    });
    assert.equal(r.status,status,method+' '+route+' '+r.status);
    if(route==='login' && r.ok){
      const cookie=r.headers.get('set-cookie');
      assert.match(cookie,/^__Host-deskhub=.*HttpOnly; Secure; SameSite=Strict/);
      assert.equal((await r.json()).token,undefined);
      return {token:cookie.split(';')[0].split('=')[1]};
    }
    if(r.headers.get('content-type')?.includes('application/json')) return r.json();
  }
  const login=async id=>(await api('login','','POST',{email:id+'@example.invalid',password})).token;
  await api('register','','POST',{},403);
  await api('login','','POST',{email:b+'@example.invalid',password:randomUUID()},401);
  for(const wrong of [{},{Origin:'https://other.invalid','X-DeskHub-Request':'1'},{Origin:'https://localhost:5173'}]){
    const res=await fetch('http://127.0.0.1:'+server.address().port+'/login',{method:'POST',headers:wrong});
    assert.equal(res.status,403);
  }
  const admin=await login(a), user=await login(b);
  const [activeSession]=await api('security/sessions',user);
  assert.ok(activeSession.current && activeSession.lastActiveAt);
  assert.equal((await api('security/sessions',user))[0].lastActiveAt,activeSession.lastActiveAt);
  await db.authSession.update({where:{id:activeSession.id},data:{lastActiveAt:new Date(0)}});
  assert.ok(Date.parse((await api('security/sessions',user))[0].lastActiveAt)>0);
  await api('security/diagnostics',user,'GET',undefined,403);
  await api('security/events',user,'GET',undefined,403);
  await api('security/events?page=-1',admin,'GET',undefined,400);
  const before=await api('security/events?failures=true',admin);
  const now=new Date();
  await db.securityEvent.createMany({data:Array.from({length:32},(_,i)=>({
    actor:a,kind:'qa361',success:false,createdAt:i===31?new Date(Date.now()-31*86400000):now
  }))});
  try {
    const paged=await api('security/events?page=2&failures=true',admin);
    assert.equal(paged.total,before.total+31);
    assert.equal(paged.events.length,10);
    assert.ok(paged.hasNext&&paged.hasPrevious);
    assert.ok(paged.events.every(e=>!e.success));
    const last=await api('security/events?page=999&failures=true',admin);
    assert.equal(last.page,last.pages);
  }finally{await db.securityEvent.deleteMany({where:{actor:a,kind:'qa361'}})}
  for(const [route,data] of [['messages',{topic:'QA',content:'Oi'}],['shortcuts',{content:'Rota'}],['links',{url:'https://example.invalid'}]]){
    const item={...data,title:'Saudação',command:'bomdia'};
    const saved=await api(route,user,'POST',item,201);
    assert.equal(saved.command,'bomdia');
    await api(route,user,'POST',{...item,command:'BOMDIA'},400);
    await api(route,admin,'POST',item,201);

  }
  const legacy = { topic: 'QA', title: 'Legado', content: 'Texto', command: 'bomdia' };
  const old = await db.message.create({data:{...legacy,userId:b}});
  const updated = await api('messages/'+old.id,user,'PUT',{...legacy,title:'Revisado'});
  assert.equal(updated.title,'Revisado');
  assert.equal(await db.message.count({where:{userId:b,command:'bomdia'}}),2);
  const writes = await Promise.all(['unico','UNICO'].map(command =>
    fetch('http://127.0.0.1:'+server.address().port+'/messages',{
      method:'POST',headers:{...require('./browserSession').headers(user),'Content-Type':'application/json'},
      body:JSON.stringify({...legacy,command})
    })
  ));
  assert.deepEqual(writes.map(r=>r.status).sort(),[201,400]);
  const rejected = writes.find(r=>r.status===400);
  assert.match((await rejected.json()).error,/Comando já usado/);
  await api('me','invalid','GET',undefined,401);
  const jwt = require('jsonwebtoken');
  const claims = jwt.decode(user);
  for (const invalid of [
    {...claims,kind:'refresh'}, {...claims,iss:'other'}, {...claims,aud:'other'}, {...claims,exp:1}
  ]) {
    const invalidToken = jwt.sign(invalid,process.env.JWT_SECRET);
    await api('me',invalidToken,'GET',undefined,401);
  }
  await api('me',jwt.sign(claims,process.env.JWT_SECRET,{algorithm:'HS384'}),'GET',undefined,401);
  await api('settings/global',user,'PUT',{sortAlpha:true},403);
  await api('settings/ai',user,'GET',undefined,403);
  await api('users',user,'GET',undefined,403);
  await api('settings/system',user,'PUT',{role:'admin'},400);
  await api('settings/system',user,'PUT',{defaultTratativaPhone:'Teste'});
  assert.equal((await api('settings/system',admin)).defaultTratativaPhone,null);
  const common={title:'Teste',userId:a};
  for(const [route,body,status] of [
    ['messages',{topic:'Teste',content:'Teste'},201],['shortcuts',{content:'Teste'},201],
    ['notes',{content:'Teste'},200],['alerts',{description:'Teste',type:'info'},200],
    ['links',{url:'https://example.invalid'},201],['quicklinks',{url:'https://example.invalid'},201]
  ]) {
    const result=await api(route,user,'POST',{...common,...body},status);
    assert.equal(result.userId,b);
    assert.equal((await api(route,admin)).some(item=>item.id===result.id),false);
  }
  for(const route of ['links','quicklinks']) await api(route,user,'POST',{title:'Teste',url:'data:text/plain,example'},400);
  await db.user.update({where:{id:a},data:{role:'user'}});
  await api('users',admin,'GET',undefined,403);
  await db.user.update({where:{id:a},data:{role:'admin'}});
  await api('users',admin);
  assert.equal(await db.aiSetting.count(),0,'Use uma base sintética limpa para o teste de IA');
  t.after(async()=>{await db.aiSetting.deleteMany({where:{id:'ai_config'}}); await db.$disconnect();});
  const raw=randomUUID();
  const ai=await api('settings/ai',admin,'PUT',{geminiKey:raw});
  assert.equal(ai.geminiKey,'***configured***');
  assert.ok(!JSON.stringify(ai).includes(raw));
  const config=()=>db.aiSetting.findUniqueOrThrow({where:{id:'ai_config'}});
  const first=await config();
  assert.notEqual(first.apiKey,raw);
  assert.equal(keys.open('apiKey',first.apiKey),raw);
  await api('settings/ai',admin,'PUT',{geminiKey:ai.geminiKey});
  assert.equal((await config()).apiKey,first.apiKey);
  await api('settings/ai',admin,'PUT',{geminiKey:null});
  assert.equal((await config()).apiKey,null);
  await api('logout',user,'POST',undefined,204);
  await api('me',user,'GET',undefined,401);
  const expired=await login(b);
  await db.authSession.updateMany({where:{userId:b},data:{expiresAt:new Date(0)}});
  await api('me',expired,'GET',undefined,401);
  const other=await login(b), change=await login(b);
  const next=randomUUID();
  await api('me/password',change,'PUT',{oldPassword:password,newPassword:next});
  for(const token of [other,change]) await api('me',token,'GET',undefined,401);
  const after=(await api('login','','POST',{email:b+'@example.invalid',password:next})).token;
  await api('users/'+b+'/reset-password',admin,'PUT',{newPassword:randomUUID()});
  await api('me',after,'GET',undefined,401);
  await db.user.delete({where:{id:a}});
  await api('me',admin,'GET',undefined,401);
});
