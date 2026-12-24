const test=require('node:test');
const assert=require('node:assert/strict');
const {randomUUID}=require('node:crypto');
const fs=require('node:fs');

const port=Number(process.env.TEST_HTTPS_PORT || 5173);
test('HTTPS '+port+', login, CSRF, duas sessões, abas, clipboard e autosave',
  {skip:!process.env.TEST_CERT}, async t=>{
  const url=new URL(process.env.DATABASE_URL);
  assert.equal(url.hostname,'127.0.0.1');
  assert.equal(url.pathname,'/deskhub_test');
  const origin='https://127.0.0.1:'+port;
  process.env.CORS_ORIGINS=origin;
  process.env.JWT_SECRET=randomUUID();
  const db=require('../src/lib/prisma');
  const original=global.fetch;
  t.after(()=>{global.fetch=original;});
  global.fetch=async (url,options)=>{
    if(url==='https://viacep.com.br/ws/80010000/json/')
      return Response.json({cep:'80010-000',localidade:'Curitiba',uf:'PR'});
    if(String(url).endsWith('/nfe/normalize'))return Response.json({detail:'Documento inválido'},{status:422});
    throw Error('Destino inesperado');
  };
  const express=require('express');
  const app=express().use(express.json(),express.static('../frontend/dist')).use('/api',require('../src/routers/routes'));
  const server=require('node:https').createServer({key:fs.readFileSync(process.env.TEST_KEY),cert:fs.readFileSync(process.env.TEST_CERT)},app);
  const id=randomUUID(),email=id+'@example.invalid',pass=randomUUID();
  const browsers=[];
  t.after(async()=>{
    await Promise.all(browsers.map(b=>b.close()));
    server.close();
    await db.attendance.deleteMany({where:{userId:id}});
    await db.user.deleteMany({where:{id}});
    await db.$disconnect();
  });
  await db.user.create({data:{id,name:'QA',email,password:await require('../src/lib/password').hash(pass)}});
  server.listen(port,'127.0.0.1');await require('node:events').once(server,'listening');
  async function open(){
    const browser=await require('puppeteer').launch({executablePath:process.env.CHROME_BIN,args:process.env.CHROME_TEST_ARGS?.split(' ')??[]});
    browsers.push(browser);
    await browser.defaultBrowserContext().overridePermissions(origin,['clipboard-read','clipboard-write']);
    const p=await browser.newPage();
    await p.setViewport({width:1440,height:900});
    await p.goto(origin);
    await p.waitForSelector('input[type=email]');
    await p.type('input[type=email]',email);
    await p.type('input[type=password]',pass);
    await p.click('button[title="Mostrar senha"]');
    assert.equal(await p.$eval('input[autocomplete=current-password]',x=>x.type==='text' && !!x.value),true);
    await p.click('button[title="Ocultar senha"]');
    const login=p.waitForResponse(r=>r.url().endsWith('/api/login'));
    await p.click('button[type=submit]');
    const r=await login;
    assert.equal(r.status(),200);assert.equal((await r.json()).token,undefined);
    await p.waitForSelector('button .lucide-chevron-down');
    const cookie=(await p.browserContext().cookies()).find(c=>c.name==='__Host-deskhub');
    assert.ok(cookie?.secure && cookie.httpOnly && cookie.sameSite==='Strict');
    assert.ok(await p.evaluate(()=>isSecureContext&&!document.cookie.includes('deskhub')&&!localStorage.getItem('deskhub_token')));
    return p;
  }
  const one=await open(),two=await open();
  const tab=await one.browser().newPage();await tab.goto(origin);
  await tab.waitForSelector('button .lucide-chevron-down');
  await one.bringToFront();
  assert.equal(await one.evaluate(async()=> (await fetch('/api/logout',{method:'POST'})).status),403);
  async function click(p,text){
    const btn=await p.waitForFunction(s=>[...document.querySelectorAll('button')].find(b=>b.innerText.trim()===s),{},text);
    await btn.evaluate(b=>b.click());
  }
  await click(one,'Busca CEP');
  await one.waitForSelector('input[placeholder="00000-000"]');
  await one.type('input[placeholder="00000-000"]','80010000');
  await one.click('button[type=submit]');
  await one.waitForFunction(()=>document.body.innerText.includes('Curitiba'));
  assert.equal(await one.evaluate(async()=>{
    const r=await fetch('/api/me');
    const form=new FormData();form.append('file',new File(['<invalid/>'],'qa.xml',{type:'application/xml'}));
    return (await fetch('/api/nfe/normalize',{method:'POST',body:form,headers:{
      'X-DeskHub-Request':'1','X-DeskHub-Session':r.headers.get('X-DeskHub-Session')}})).status;
  }),422);
  await one.click('button .lucide-chevron-down');
  await click(one,'Configuracoes');
  await click(one,'Segurança');
  await one.waitForSelector('#account-current');
  for(const key of ['current','new','confirm'])await one.type('#account-'+key,'synthetic');
  await one.click('#account-new + button');
  assert.deepEqual(await one.$$eval('[id^=account-]',xs=>xs.map(x=>x.type)),['password','text','password']);
  await click(one,'Segurança e infraestrutura');
  await one.waitForFunction(()=>document.body.innerText.includes('Este dispositivo'));
  await one.waitForFunction(()=>document.body.innerText.includes('Última atividade aproximada'));
  assert.equal(await one.evaluate(()=>document.body.innerText.includes('Diagnóstico do sistema - DeskHub')),false);
  await db.user.update({where:{id},data:{role:'admin'}});
  await two.bringToFront();
  await two.reload();
  await two.waitForSelector('button .lucide-chevron-down');
  await two.click('button .lucide-chevron-down');
  await click(two,'Configuracoes');
  await db.securityEvent.createMany({data:Array.from({length:21},()=>({kind:'qa361paging',success:false,actor:id}))});
  t.after(async()=>db.securityEvent.deleteMany({where:{actor:id,kind:'qa361paging'}}));
  await click(two,'Segurança e infraestrutura');
  await two.waitForSelector('nav[aria-label="Páginas de eventos"]');
  await click(two,'Próxima');
  await two.waitForSelector('nav[aria-label="Páginas de eventos"] button[aria-current=page]');
  await two.waitForFunction(()=>document.querySelector('nav[aria-label="Páginas de eventos"] button[aria-current=page]')?.textContent==='2');
  await two.click('.dh-security article:last-child label input');
  await two.waitForFunction(()=>document.querySelector('nav[aria-label="Páginas de eventos"] button[aria-current=page]')?.textContent==='1');
  await two.waitForFunction(()=>document.body.innerText.includes('Últimos 30 dias'));
  assert.ok(await two.evaluate(()=>document.body.innerText.includes('Relatório do servidor indisponível') ||
    document.body.innerText.includes('Última cópia íntegra')));
  await db.user.update({where:{id},data:{role:'user'}});
  await one.bringToFront();
  await click(one,'Atendimentos');await one.waitForSelector('.dh-collapsed');await click(one,'Novo');
  await one.waitForSelector('#attendance-description');
  await one.type('#attendance-description','teste seguro');
  await one.waitForSelector('[data-internal-id]');
  await one.click('[title="Copiar Descrição Completa"]');
  await one.waitForFunction(async()=> (await navigator.clipboard.readText()).includes('teste seguro'));
  // The internal ID acknowledges creation, not the later debounced save.
  const saved = await db.attendance.findFirstOrThrow({where:{userId:id}});
  const deadline = performance.now() + 5000;
  let description = saved.descricao;
  while (description !== 'teste seguro' && performance.now() < deadline) {
    await new Promise(resolve => setTimeout(resolve, 100));
    description = (await db.attendance.findUniqueOrThrow({where:{id:saved.id}})).descricao;
  }
  assert.equal(description,'teste seguro');
  async function action(p,target){
    return p.evaluate(async target=>{
      const me=await fetch('/api/me');
      const headers={'X-DeskHub-Request':'1','X-DeskHub-Session':me.headers.get('X-DeskHub-Session'),'X-Confirm':target};
      const r=await fetch('/api/security/sessions/'+target,{headers,method:'DELETE'});
      return r.status;
    },target);
  }
  assert.equal(await action(one,'others'),204);
  assert.equal(await two.evaluate(async()=> (await fetch('/api/me')).status),401);
  await one.reload();
  await one.waitForFunction(() =>
    document.querySelector('[data-attendance-open="restore"][data-workspace-phase="open"] #attendance-description')?.value === 'teste seguro'
  );
  await one.click('.ws-minimize');
  await one.waitForSelector('[data-attendance-open]', {hidden:true});
  await one.waitForSelector('button .lucide-chevron-down');
  await one.click('button .lucide-chevron-down');
  await click(one,'Sair da conta');
  await tab.waitForSelector('input[type=email]');
  assert.equal(await one.evaluate(async()=> (await fetch('/api/me')).status),401);
});
