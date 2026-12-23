import test from 'node:test';
import assert from 'node:assert/strict';
import {prepare,contextFor,withMeta,executePlan} from '../src/automation/run.js';
import {validate,hubProperties} from '../src/automation/engine.js';
import {Budget} from '../src/automation/budget.js';
import {createLookup} from '../src/automation/dataflow.ts';

const item={kind:'Mensagem',command:'REJ-481',id:'m',text:'**Resposta**\n[Ajuda](https://example.org)',title:'481 - {{cliente}}',topic:'Fiscal'};
const lib={vars:['titulo','texto'].map(name=>({kind:'slot',id:name,label:name,name})),hub:[item]};
const source=withMeta({clientName:'Teste',descricao:'',ticket:'',cnpj:'',tratativa:'',notes:''},contextFor('Teste'));
function scenario(){
 const results=[{id:'t',name:'titulo',property:'title',slot:'titulo'},{id:'v',name:'corpo',property:'value',slot:'texto'},{id:'c',name:'categoria',property:'topic'}];
 const query={id:'q',kind:'lookup',name:'legacy',entity:'Mensagem',parts:[{kind:'text',text:'rej-481'}],next:'consume',results};
 const consume={id:'consume',kind:'transform',method:'join',name:'destino',parts:['result:t','result:c','command','registered','found'].map(port=>({kind:'output',ref:'q',port})),next:'end'};
 const flow={id:'f',name:'Teste',type:'both',trigger:'manual',order:1,first:'q',nodes:[query,consume]};
 return {results,query,flow,input:{lib,flows:[flow],source,type:'phone'}};
}
test('Publicações e saída temporária estáveis na reordenação, texto literal e apenas uma consulta',async()=>{
 const {input,results,flow}=scenario();
 results.reverse();
 const meter=new Budget({remote:true});let calls=0;
 const plan=await executePlan(input,meter,{lookup(n,s){calls++;return createLookup(lib)(n,s)}});
 assert.equal(calls,1);
 assert.equal(plan.trace.at(-1).output,item.title+'Fiscalrej-481REJ-481true');
 const d=JSON.parse(plan.form.automationMeta).dynamic;
 assert.deepEqual(d.values.map(v=>v.text),[item.text,item.title]);
 results.splice(0,1);
 assert.ok(validate(flow,lib).some(e=>e.node==='consume'));
});
test('Ausência obrigatória não aplica parte da consulta. Alternativa só quando explícita',()=>{
 const {input,results}=scenario();
 input.lib={...lib,hub:[{...item,topic:''}]};
 assert.throws(()=>prepare(input),e=>/Propriedade ausente/.test(e.message)&&!e.trace.at(-1).results);
 assert.equal(JSON.parse(source.automationMeta).dynamic,undefined);
 results[2].fallback='Sem categoria';
 assert.ok(prepare(input).trace.at(-1).output.includes('Sem categoria'));
});
test('Rejeita nome, propriedade, destino, ciclos, duplicidade, tipo e excesso de saídas',()=>{
 for(const mutate of [
 ({results:r})=>r[1].id='t',({results:r})=>r[1].slot='titulo',({results:r})=>r[1].name='titulo',
 ({results:r})=>r[1].name='--',({results:r})=>r[1].property='userId',({results:r})=>r[1].slot='cliente',
 ({results:r})=>r.push(...Array(6).fill(r[1])),({query:q})=>q.entity='Rota',
 ({query:q})=>q.parts=[{kind:'variable',ref:'titulo'}],
 ({results:r})=>Object.assign(r[0],{property:'found',fallback:'x'})]){
 const s=scenario();mutate(s);assert.ok(validate(s.flow,lib).length);
 }
 for(const type of ['Emoji','Rota','Link'])assert.ok(!Object.hasOwn(hubProperties(type),'topic'));
});
test('Por ID distingue comando ausente, opcional e registro excluído',()=>{
 const {query,input,results}=scenario();Object.assign(query,{byId:true,ref:'m'});
 input.lib={...lib,hub:[{...item,command:null}]};
 results.push({property:'registered',name:'registrado',id:'r'});
 assert.throws(()=>prepare(input),/ausente/);
 results[3].optional=true;
 assert.equal(prepare(input).trace[0].ports['result:r'],'');
 input.lib.hub=[];assert.throws(()=>prepare(input),/excluída/);
});
