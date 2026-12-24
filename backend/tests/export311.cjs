// In-process HTTP test at the router boundary, isolated analyzer only.
const assert=require('node:assert/strict');
const fs=require('node:fs');
const {once}=require('node:events');
const {randomUUID}=require('node:crypto');
const {zipSync,strToU8}=require('fflate');
const express=require('express');
assert.equal(process.env.NFE_ANALYZER_URL,'http://127.0.0.1:58311');
async function run(){
 const owner=randomUUID(), app=express().use(express.json()).use((req,res,next)=>{req.userId=owner;next()});
 app.use('/fiscal',require('../src/routers/fiscal'));
 const server=app.listen(0,'127.0.0.1');
 await once(server,'listening');
 const url='http://127.0.0.1:'+server.address().port+'/fiscal/';
 const post=(action,data)=>fetch(url+action,{method:'POST',...(data instanceof FormData?{body:data}:{headers:{'Content-Type':'application/json'},body:JSON.stringify(data)})});
 const folder='../report/311/exports/';
 fs.mkdirSync(folder,{recursive:true});
 try{
 const base=fs.readFileSync('../nfe-analyzer/test_fiscal.py','utf8').split('f"""')[1].split('"""')[0].replaceAll('{price}','1.25').replaceAll('{key}','41261212ABC34501DE35550010000000011000000016');
 const xml=base.replace(/<det nItem="1">[\s\S]*?<\/det>/,s=>Array.from({length:26},(_,i)=>s.replace('nItem="1"','nItem="'+(i+1)+'"').replace('Amostra',i===25?'=1+1':'Amostra '+(i+1)).replace('<xProd>','<cProd>0007</cProd><xProd>')).join(''));
 const prefix='41261212ABC34501DE3555001000000002100000001';
 const sum=[...prefix].reverse().reduce((a,c,i)=>a+(c.charCodeAt(0)-48)*(2+i%8),0);
 const dv=11-sum%11;
 const other=base.replaceAll('41261212ABC34501DE35550010000000011000000016',prefix+(dv>=10?0:dv)).replace('<nNF>1','<nNF>2');
 for(const kind of ['invalid','conflict','both']){
 const entries={'good.xml':strToU8(xml)};
 if(kind!=='conflict')entries['bad.xml']=strToU8('invalid');
 if(kind!=='invalid'){
   entries['first.xml']=strToU8(other);
   entries['second.xml']=strToU8(other.replace('Amostra','Conflito'));
 }
 const data=new FormData();
 data.append('file',new Blob([zipSync(entries)]),'probe.zip');
 const imported=await post('import',data);
 assert.equal(imported.status,200);
 const pending=await imported.json();
 const s=await(await post('confirm',{id:pending.id})).json();
 const fields=['cProd','xProd','vUnCom','vProd'].map(t=>'infNFe/det/prod/'+t);
 const config={id:s.id,revision:s.revision,scope:'item',columns:fields,search:'=1+1',totals:true,inconsistencies:true,metadata:true,size:25};
 const denied=await post('export',{...config,format:'json'});
 assert.equal(denied.status,409);
 for(const range of ['all','searched','page']){
  for(const format of ['csv','txt','xlsx','pdf','json']){
   const result=await post('export',{...config,format,range,confirmed:true,...(range==='page'?{page:1,search:''}:{})});
   assert.equal(result.status,200);
   assert.ok(result.headers.get('content-disposition').includes('_parcial.'+format));
   fs.writeFileSync(folder+kind+'-'+range+'.'+format,Buffer.from(await result.arrayBuffer()));
  }
 }
 }
 console.log('45 arquivos exportados');
 if(process.env.QA_DENSE){
   const form=new FormData();
   form.append('file',new Blob([fs.readFileSync(process.env.QA_DENSE)]),'dense.zip');
   // Use the same staged upload as the batch workspace for large archives.
   form.append('staged','1');
   const start=performance.now();
   const reply=await post('import',form);
   console.log('Dense HTTP',reply.status,Math.round(performance.now()-start));
   assert.equal(reply.status,200);
   let pending=await reply.json();
   assert.ok(pending.ticket);
   for(let i=0;pending.ticket && i<900;i++){
     await new Promise(resolve=>setTimeout(resolve,1500));
     const progress=await post('progress',pending);
     assert.equal(progress.status,200);
     pending=await progress.json();
   }
   assert.ok(!pending.ticket);
   assert.equal(pending.documents.length,101);
   assert.equal(pending.errors.length,0);
   const active=await(await post('confirm',{id:pending.id})).json();
   const imported=performance.now();
   const productValuePath='infNFe/det/prod/vProd';
   const payload={id:active.id,revision:active.revision,scope:'item',columns:['numero',productValuePath],page:4000,size:25};
   const result=await(await post('query',payload)).json();
   assert.equal(result.count,100091);
   assert.equal(result.totals[productValuePath],'125113.75');
   const queried=performance.now();
   const response=await post('export',{...payload,format:'json',range:'page',totals:true,metadata:true});
   const data=await response.json();
   assert.equal(data.rows.length,25);
   assert.equal(data.totais[productValuePath],'31.25');
   const elapsed={importMs:imported-start,queryMs:queried-imported,exportMs:performance.now()-queried,totalMs:performance.now()-start};
   fs.writeFileSync(folder+'dense.json',JSON.stringify(elapsed));
   console.log(elapsed);
 }
 if(process.env.QA_COMPLEX){
   const archive=fs.readFileSync(process.env.QA_COMPLEX);
   const form=new FormData();
   form.append('file',new Blob([archive]),'complex.zip');
   const before=performance.now();
   const pending=await(await post('import',form)).json();
   assert.equal(pending.documents.length,12);
   assert.equal(pending.errors.length,0);
   const active=await(await post('confirm',{id:pending.id})).json();
   const imported=performance.now();
   const productValuePath='infNFe/det/prod/vProd';
   const payload={id:active.id,revision:active.revision,scope:'item',columns:['numero',productValuePath],size:25};
   const result=await(await post('query',payload)).json();
   assert.equal(result.count,1200);
   assert.equal(result.totals[productValuePath],'1500.00');
   const queried=performance.now();
   const response=await post('export',{...payload,format:'json',range:'all',totals:true,metadata:true});
   assert.ok(!response.headers.get('content-disposition').includes('parcial'));
   const data=await response.json();
   assert.equal(data.rows.length,1200);
   assert.equal(data.totais[productValuePath],'1500.00');
   const elapsed={importMs:imported-before,queryMs:queried-imported,exportMs:performance.now()-queried,totalMs:performance.now()-before};
   fs.writeFileSync(folder+'http.json',JSON.stringify(elapsed));
   console.log(elapsed);
 }

 }finally{server.close()}
}
run().catch(err=>{console.error(err.message);process.exitCode=1});
