const test=require('node:test'),assert=require('node:assert/strict');
const {createLookup}=require('../src/lib/cep');
test('CEP: validação, concorrência, contrato, cache e falhas',async()=>{
 let calls=0;
 const lookup=createLookup(async(url,opts)=>{
   calls++;assert.equal(opts.redirect,'manual');assert.equal(url,'https://viacep.com.br/ws/80010000/json/');
   return Response.json({cep:'80010-000',localidade:'Curitiba',uf:'PR',secret:1});
 },{CEP_CONCURRENT:1});
 for(const bad of ['8001','80010-0000','80a10000','../80010000'])assert.equal((await lookup(bad)).status,400);
 const p=lookup('80010000'),q=lookup('80010-000');
 assert.equal((await lookup('11111111')).status,429);
 assert.deepEqual(await p,await q);
 const {data}=await lookup('80010000');
 assert.equal(data.bairro,'');assert.equal(data.secret,undefined);assert.equal(calls,1);
 for(const [status,fn] of [[404,()=>Response.json({erro:'true'})],[502,()=>new Response('invalid')],[503,()=>Promise.reject(Error())],[504,()=>Promise.reject(new DOMException('','TimeoutError'))]]){
   assert.equal((await createLookup(fn)('80010000')).status,status);
 }
});

test('CEP: LRU, limite externo, falhas sem cache e redirecionamento',async()=>{
 let calls=0;
 const lookup=createLookup(async url=>{
   calls++;
   const cep=url.split('/')[4];
   if(cep==='11111111')return Response.redirect('https://example.invalid/');
   return Response.json({cep,localidade:'Curitiba',uf:'PR'});
 },{CEP_CACHE_SIZE:1,CEP_PER_MINUTE:5});
 for(const id of ['80010000','80010001','80010000'])assert.equal((await lookup(id)).status,200);
 assert.equal(calls,3);
 for(let i=0;i<2;i++)assert.equal((await lookup('11111111')).status,502);
 assert.equal((await lookup('80010002')).status,429);
 assert.equal((await lookup('80010000')).status,200);
});
