const test = require('node:test');
const assert = require('node:assert/strict');
const express = require('express');
const { randomUUID } = require('node:crypto');
const { once } = require('node:events');
const url = new URL(process.env.DATABASE_URL);
assert.equal(url.host, '127.0.0.1:5432');
assert.equal(url.pathname, '/deskhub_test');
process.env.JWT_SECRET = randomUUID();
const db = require('../src/lib/prisma');
const { issue } = require('../src/lib/sessions');
const { signIn, headers } = require('./browserSession');

test('Finalização e cópia por aba com clipboard real do Chromium', {timeout:90000}, async (t) => {
  const userId = randomUUID();
  const app = express().use(express.json()).use(express.static('../frontend/dist'));
  let refuse = false, writes = 0;
  const pending = Promise.withResolvers();
  const firstSave = Promise.withResolvers();
  app.put('/api/attendances/:id/finalize', (req, res, next) => {
    writes++;
    if (writes === 1) return firstSave.resolve(next);
    if (refuse) return res.sendStatus(400);
    next();
  });
  app.put('/api/attendances/:id', (req, res, next) => {
    if (req.body.descricao === 'Pendente') pending.resolve(next);
    else next();
  });
  app.use('/api', require('../src/routers/routes'));
  const server = app.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const origin = 'http://127.0.0.1:' + server.address().port;
  let browser;
  t.after(async () => {
    await browser?.close();
    server.close();
    await db.attendance.deleteMany({where:{userId}});
    await db.user.deleteMany({where:{id:userId}});
    await db.$disconnect();
  });
  await db.user.create({data:{id:userId, name:'QA', email:userId+'@example.invalid',password:'!'}});
  const token = await issue(userId,null,'test');
  browser = await require('./qaBrowser')(false);
  await browser.defaultBrowserContext().overridePermissions(origin,['clipboard-read','clipboard-write']);
  const p = await browser.newPage();
  p.setDefaultTimeout(10000);
  await p.setViewport({width:1500,height:950});
  await signIn(p,origin,token);
  const errors = [];
  p.on('pageerror',e=>errors.push(e.message));
  const button = label => p.waitForFunction(s=>[...document.querySelectorAll('button')]
    .find(b=>b.innerText.trim()===s && b.offsetWidth && !b.disabled),{},label);
  const click = async label => (await button(label)).click();
  const open = () => p.waitForSelector('[data-workspace-phase="open"] #attendance-form');
  const closed = () => p.waitForSelector('[data-attendance-open]',{hidden:true});
  const read = () => p.evaluate(()=>navigator.clipboard.readText());
  const edit = async (selector,text) => {
    await p.focus(selector);
    await p.keyboard.down('Control');
    await p.keyboard.press('a');
    await p.keyboard.up('Control');
    await p.keyboard.sendCharacter(text);
  };
  const field = '#tratativa-textarea';
  const create = async name => {
    await click('Novo');
    await open();
    await edit('#attendance-description',name);
  };
  const card = async name => {
    const el = await p.waitForFunction(s=>[...document.querySelectorAll('p')]
      .find(e=>e.textContent===s && e.offsetWidth),{},name);
    await el.click();
    await open();
  };
  const confirm = async (name,text) => {
    await closed();
    assert.equal(await read(),text);
    const row = await db.attendance.findFirstOrThrow({where:{userId,descricao:name}});
    assert.equal(row.status,'finalized');
    assert.equal(row.tratativa,text);
    assert.equal(JSON.parse(row.automationMeta).snapshot.tratativa,text);
    await p.waitForFunction(s=>[...document.querySelectorAll('p')]
      .some(e=>e.textContent===s && e.parentElement.parentElement.innerText.includes('Finalizado')),{},name);
    assert.equal(await p.$('[data-attendance-open]'),null);
  };
  await p.goto(origin);
  await click('Atendimentos');
  const a = '  Ação #1 🌐  \n\n  última linha!  ', b = 'Outra tratativa';
  await create('Ligação A');
  await edit(field,a);
  await (await button('Finalizar')).click({clickCount:2});
  const proceed = await firstSave.promise;
  assert.equal(await read(),a);
  assert.ok(await p.$('#attendance-form'));
  proceed();
  await confirm('Ligação A',a);
  assert.equal(writes,1);
  await click('Tickets');
  await create('Ticket B');
  await edit(field,b);
  await click('Finalizar');
  await confirm('Ticket B',b);
  await p.reload();
  await click('Atendimentos');
  await click('Ligações');
  await card('Ligação A');
  await click('Copiar e fechar');
  await closed();
  assert.equal(await read(),a);
  assert.equal(writes,2);
  await create('Pendente');
  await edit(field,'Texto de outra aba');
  await p.click('.ws-minimize');
  await closed();
  await create('Atual');
  await edit(field,b);
  await t.test('Resposta tardia de outra aba',async()=>{
    const release = await pending.promise;
    const response = p.waitForResponse(r=>r.request().method()==='PUT' && r.request().postData()?.includes('Pendente'));
    release();
    await response;
    assert.equal(await p.$eval(field,e=>e.textContent),b);
  });
  refuse = true;
  await click('Finalizar');
  await p.waitForFunction(()=>document.body.innerText.includes('Falha ao salvar'));
  assert.equal(await p.$eval(field,e=>e.textContent),b);
  refuse = false;
  await p.evaluate(()=>{
    window.panel = document.querySelector('[data-attendance-open]');
    navigator.clipboard.writeText = async()=>{throw Error('denied')};
    document.execCommand = ()=>true;
  });
  await click('Finalizar');
  await button('Copiar e fechar');
  assert.equal(await p.evaluate(()=>window.panel===document.querySelector('[data-attendance-open]') &&
    document.body.innerText.includes('Falha na cópia')),true);
  await click('Copiar e fechar');
  await p.waitForFunction(()=>document.body.innerText.includes('Não foi possível copiar'));
  await p.evaluate(()=>{delete navigator.clipboard.writeText; delete document.execCommand});
  await click('Copiar e fechar');
  await confirm('Atual',b);
  assert.equal(writes,4);
  await p.waitForSelector('.ws-dock');
  const draft = {id:'create',name:'Automação',description:'Teste',type:'both',trigger:'create',
    order:1, first:'write',nodes:[{id:'write',kind:'action',field:'tratativa',mode:'after',
      parts:[{kind:'text',text:' Automático'}],next:'end'}]};
  const result = await fetch(origin+'/api/studio',{method:'PUT',
    headers:{...headers(token),'Content-Type':'application/json'},
    body:JSON.stringify({vars:[],flows:[{draft}],bindings:{},version:1,revision:0,activate:draft.id})});
  assert.equal(result.status,200,await result.text());
  await click('Novo');
  await open();
  await p.waitForFunction(()=>document.querySelector('#tratativa-textarea').textContent.includes('Automático'));
  await edit('#attendance-description','Automação');
  await click('Finalizar');
  await confirm('Automação','Olá, tudo bem?\n\nConforme conversamos... Automático');
  assert.deepEqual(errors,[]);
});
