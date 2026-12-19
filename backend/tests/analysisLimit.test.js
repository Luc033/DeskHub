const test=require('node:test');
const assert=require('node:assert/strict');
const {EventEmitter}=require('node:events');
test('NF-e: desconexão não libera os dois trabalhos',async()=>{
 const limit=require('../src/lib/analysisLimit')();
 let count=0;
 const pending=[];
 const handler=limit((req,res,next)=>next(),async()=>{
   count++;
   await new Promise(resolve=>pending.push(resolve));
 });
 function send(){
   const res=Object.assign(new EventEmitter(),{status(code){this.code=code;return this;},json(){}});
   handler({},res,assert.fail);
   res.emit('close');res.emit('finish');
   return res.code;
 }
 send();send();
 await Promise.resolve();
 assert.equal(send(),429);assert.equal(count,2);
 pending.shift()();
 await new Promise(setImmediate);
 assert.equal(send(),undefined);assert.equal(send(),429);
 await Promise.resolve();pending.forEach(done=>done());
});

test('NF-e: abortar HTTP não cancela trabalho, falhas devolvem capacidade',async t=>{
 const {createServer}=require('node:http');
 const {once}=require('node:events');
 const limit=require('../src/lib/analysisLimit')();
 const pending=[];
 let ready;
 const started=new Promise(resolve=>{ready=resolve;});
 let active=0,peak=0;
 const handler=limit((req,res,next)=>next(),async(req,res)=>{
   active++;peak=Math.max(peak,active);
   try{
     if(req.url==='/timeout')throw new Error('timeout');
     if(req.url==='/wait')await new Promise(resolve=>{
       pending.push(resolve);if(pending.length===2)ready();
     });
     res.end('ok');
   }finally{active--;}
 });
 const server=createServer((req,res)=>{
   res.status=code=>{res.statusCode=code;return res;};
   res.json=()=>res.end();
   handler(req,res,()=>{res.statusCode=504;res.end();});
 });
 server.listen(0,'127.0.0.1');await once(server,'listening');
 t.after(()=>{pending.forEach(f=>f());server.closeAllConnections();server.close();});
 const url='http://127.0.0.1:'+server.address().port;
 const controller=new AbortController();
 const calls=[1,2].map(()=>fetch(url+'/wait',{signal:controller.signal}).catch(e=>e.name));
 await started;controller.abort();
 assert.deepEqual(await Promise.all(calls),['AbortError','AbortError']);
 assert.equal((await fetch(url)).status,429);
 pending.forEach(resolve=>resolve());await new Promise(setImmediate);
 assert.equal((await fetch(url+'/timeout')).status,504);
 assert.equal((await fetch(url)).status,200);
 assert.equal(peak,2);assert.equal(active,0);
});
