// Two independent principals at the authenticated router boundary, synthetic ZIP only.
const { randomUUID } = require('node:crypto');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const { once } = require('node:events');
const express = require('express');
assert.equal(process.env.NFE_ANALYZER_URL,'http://127.0.0.1:58311');
const router = require('../src/routers/fiscal');
async function client() {
  const id=randomUUID();
  const app=express().use(express.json()).use((req,res,next)=>{req.userId=id;next()}).use('/test',router);
  const server=app.listen(0,'127.0.0.1');
  await once(server,'listening');
  return {server, async post(action,data,expected=200){
    const form=data instanceof FormData;
    const r=await fetch('http://127.0.0.1:'+server.address().port+'/test/'+action,
      {method:'POST',headers:form?{}:{'content-type':'application/json'},body:form?data:JSON.stringify(data)});
    const result=await r.json();
    assert.equal(r.status,expected,action+' '+r.status+' '+(result.error||''));
    return result;
  }};
}
async function run(){
  const clients=await Promise.all([client(),client()]);
  try{
    const payload=fs.readFileSync(process.env.QA_DENSE);
    const start=performance.now();
    const tickets=await Promise.all(clients.map(({post})=>{
      const f=new FormData();
      f.append('file',new Blob([payload]),'synthetic.zip');
      f.append('staged','1');
      return post('import',f);
    }));
    assert.ok(tickets[0].ticket && tickets[1].ticket);
    await clients[1].post('progress',tickets[0],410);
    const ready=await Promise.all(clients.map(async({post},i)=>{
      for(let n=0;n<900;n++){
        const result=await post('progress',tickets[i]);
        if(!result.ticket){
          assert.equal(result.active,false);
          assert.equal(result.documents.length,101);
          return {id:result.id,ms:performance.now()-start,polls:n+1};
        }
        await new Promise(resolve=>setTimeout(resolve,1500));
      }
      throw Error('Tempo de ensaio excedido');
    }));
    const productValuePath='infNFe/det/prod/vProd';
    const reports=await Promise.all(clients.map(async({post},i)=>{
      const {id,ms,polls}=ready[i];
      const {revision}=await post('confirm',{id});
      const result=await post('query',{id,revision,scope:'item',columns:[productValuePath],size:25,page:4000});
      assert.equal(result.count,100091);
      assert.equal(result.rows.length,25);
      assert.equal(result.totals[productValuePath],'125113.75');
      await post('close',{id});
      return {ms,polls,rows:result.count,total:result.totals[productValuePath],overallMs:performance.now()-start};
    }));
    fs.writeFileSync('../report/311/concurrent.json',JSON.stringify(reports));
    console.log(reports);
  }finally{clients.forEach(({server})=>server.close())}
}
run().catch(e=>{console.error(e.message);process.exitCode=1});
