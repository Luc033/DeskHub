// Run with node --expose-gc tests/hub-results.bench.mjs
import {prepare,contextFor,withMeta} from '../src/automation/run.js';
import {performance} from 'node:perf_hooks';
const vars=['texto','titulo'].map(name=>({kind:'slot',name,label:name,id:name}));
const item={id:'m',kind:'Mensagem',title:'Rejeição 481',topic:'QA',command:'rej-481',text:'Teste '.repeat(350)};
const source=withMeta({clientName:'QA',descricao:'',ticket:'',cnpj:'',tratativa:'',notes:''},contextFor('QA'));
for (const multiple of [false,true]){
 const node={id:'q',kind:'lookup',entity:'Mensagem',parts:[{kind:'text',text:item.command}],next:'end'};
 if(multiple) node.results=vars.map((v,i)=>({id:v.id,slot:v.id,property:i?'title':'value',name:v.name}));
 else Object.assign(node,{name:'texto',slot:'texto'});
 const flow={id:'f',name:'Demo',order:0,type:'both',trigger:'manual',first:'q',nodes:[node]};
 const run=()=>prepare({lib:{vars,hub:[item]},flows:[flow],source,type:'phone'});
 for(let i=0;i<150;i++)run();
 const times=[];
 global.gc?.();
 const before=process.memoryUsage().heapUsed;
 for(let i=0;i<1000;i++){
 const start=performance.now();
 run();
 times.push(performance.now()-start);
 }
 const rawHeap=process.memoryUsage().heapUsed-before;
 times.sort((a,b)=>a-b);
 console.log({multiple,p50:times[500],p95:times[950],rawHeap,logicalBytes:run().usage.bytes,planBytes:Buffer.byteLength(run().form.automationMeta)});
}
