// Synthetic accounts on the disposable fiscal suite only, with a local streaming TLS proxy.
const assert=require('node:assert/strict');
const fs=require('node:fs');
const http=require('node:http');
const {once}=require('node:events');
const {randomUUID}=require('node:crypto');
const url=new URL(process.env.DATABASE_URL);
assert.equal(url.host,'127.0.0.1:55311');
assert.equal(url.pathname,'/fiscal311_test');
assert.equal(process.env.NFE_ANALYZER_URL,'http://127.0.0.1:58311');
const db=require('../src/lib/prisma');
async function run(){
 const express=require('express');
 const app=express().use(express.json()).use(express.static('../frontend/dist')).use('/api',require('../src/routers/routes'));
 const backend=app.listen(0,'127.0.0.1');
 await once(backend,'listening');
 const proxy=require('node:https').createServer({cert:fs.readFileSync(process.env.TEST_CERT),key:fs.readFileSync(process.env.TEST_KEY)},(req,res)=>{
   const upstream=http.request({hostname:'127.0.0.1',port:backend.address().port,path:req.url,headers:req.headers,method:req.method},r=>{
     res.writeHead(r.statusCode,r.headers);r.pipe(res);
   });
   upstream.on('error',()=>{res.destroy()});req.pipe(upstream);
 });
 proxy.listen(0,'127.0.0.1');
 await once(proxy,'listening');
 const origin='https://127.0.0.1:'+proxy.address().port;
 process.env.CORS_ORIGINS=origin;
 let browser;
 try{
  browser=await require('puppeteer').launch({executablePath:process.env.CHROME_BIN,args:[process.env.CHROME_TEST_ARGS]});
  const pages=await Promise.all([1,2].map(async i=>{
   const password=randomUUID(),email=randomUUID()+'@example.invalid';
   await db.user.create({data:{id:randomUUID(),name:'Load '+i,email,password:await require('bcryptjs').hash(password,10),role:'admin'}});
   const ctx=await browser.createBrowserContext(),p=await ctx.newPage();
   await require('./viewport')(p,1500,940);
   p.on('response',r=>{if(r.status()>=400)console.log(i,r.status(),new URL(r.url()).pathname)});
   const click=async text=>{
     console.log(i,text);
     const b=await p.waitForFunction(t=>[...document.querySelectorAll('button')].find(e=>e.offsetWidth&&!e.disabled&&(e.innerText.trim()===t||(t==='Análise em lote'&&e.innerText.includes(t)))),{},text);
     await b.asElement().click();
   };
   await p.goto(origin);await p.waitForSelector('input[type=email]');
   await p.type('input[type=email]',email);await p.type('input[type=password]',password);await p.keyboard.press('Enter');
   await click('Leitor NF-e');await click('Análise em lote');
   const input=await p.waitForSelector('input[accept^=".zip"]');

   return {p,input,click};
  }));
  const start=performance.now();
  const results=await Promise.all(pages.map(async({p,input,click},i)=>{
    const route=(r,name)=>r.url().endsWith('/workspace/'+name);
    const ready=p.waitForResponse(r=>route(r,'confirm')||(r.url().includes('/workspace/')&&!r.ok()),{timeout:1200000});
    await input.uploadFile('../report/311/dense.zip');
    const response=await ready;
    assert.equal(response.status(),200,new URL(response.url()).pathname);
    const imported=performance.now()-start;
    console.log('prepared',i,imported);
    const data=p.waitForResponse(r=>route(r,'query'),{timeout:125000});
    await click('Itens');
    await click('Analisar');
    const result=await (await data).json();
    assert.equal(result.items,100091);
    assert.equal(result.documents,101);
    assert.equal(result.totals['infNFe/det/prod/vProd'],'125113.75');
    await p.waitForFunction(()=>document.body.innerText.includes('Consultar registros'));
    const ms=performance.now()-start;
    await p.screenshot({path:'../report/311/load-'+i+'.png'});
    return {imported,ms,items:result.items,documents:result.documents,totals:result.totals};
  }));
  console.log(results);
  fs.writeFileSync('../report/311/load.json',JSON.stringify(results));
 } finally {await browser?.close();proxy.close();backend.close();await db.$disconnect()}
}
run().catch(e=>{console.error(e.stack.slice(0,530));process.exitCode=1});
