// Run from frontend after python -m tools.coverage > ../report/311/paths.json
import {createServer} from 'vite';
import fs from 'node:fs';
import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
const read=path=>JSON.parse(fs.readFileSync(path,'utf8').replace(/^\uFEFF/,''));
const evidence=read('../report/311/paths.json');
const checked=read('../report/311/xsd-proof.json');
const fields=read('../nfe-analyzer/app/fiscal/fields.json');
const catalog=read('src/features/nfe/catalog.json');
const app=await createServer({configFile:false,optimizeDeps:{noDiscovery:true,include:[]},server:{middlewareMode:true,hmr:false},appType:'custom',esbuild:{jsx:'automatic'}});
try{
 const {Fields}=await app.ssrLoadModule('/src/features/nfe/components/Fiscal.jsx');
 const {Catalog,Mode,Layout,display}=await app.ssrLoadModule('/src/features/nfe/components/values.js');
 const records=[['caminho','versões do pacote','tipo','cardinalidade local','alternativa','descrição','escopo','extração XML e projeção','apresentação isolada','interpretação do valor','aplicabilidade estrutural','soma','evidência','XML sintético → individual → lote → dados de exportação','visibilidade por leiaute 2.00 / 3.10 / 4.00','casos infNFe conformes ao XSD','pacotes testados','homologação fiscal']];
 const counts={paths:0,extracted:0,rendered:0,matched:0,crossChecked:0};
 for(const [key,variants] of Object.entries(fields)){
  const p=evidence[key],at=key.lastIndexOf('/'),parent=at<0?'':key.slice(0,at),tag=key.slice(at+1);
  const meta=catalog[parent]?.[tag];
  const render=(data,full,layout=null)=>renderToStaticMarkup(React.createElement(Layout.Provider,{value:layout},React.createElement(Catalog.Provider,{value:catalog},React.createElement(Mode.Provider,{value:full},React.createElement(Fields,{data,path:parent,only:tag})))));
  const group=variants.at(-1)[1]==='group';
  const value=group?{probe:'001'}:p.sample;
  const markup=render({[tag]:value},false);
  const expected=group?'001':display(tag,p.sample);
  const shown=markup.includes(expected)&&!markup.includes('Valor inválido');
  const missing=render({},true).includes('Não informado');
  const hidden=!render({},false).includes('Não informado');
  const matched=(meta||(!parent&&group))&&hidden&&missing===(!group&&!meta?.choice);
  if(p.injected||p.fixture!==undefined) counts.crossChecked++;counts.paths++;counts.extracted+=Number(p.extracted);counts.rendered+=Number(shown);counts.matched+=Number(!!matched);
  const layouts = [['2.00',['p6v']],['3.10',['p8i2']],['4.00',['b130','h103','i102','i103']]];
  const results = layouts.map(([layout,packages])=>{
    const supported=variants.some(([v])=>v.some(id=>packages.includes(id)));
    const placeholder=render({},true,layout).includes('Não informado');
    if (placeholder !== (supported && !group && !meta?.choice)) throw Error(layout+' '+key);
    if (!render({[tag]:value},false,layout).includes(expected)) throw Error('valor '+layout+' '+key);
    return supported ? (placeholder ? 'exibe ausência' : 'só presente') : 'fora do catálogo';
  });
  for(const [revs,type,card,choice,label] of variants){
   const cases=(checked[key]||[]).filter(id=>revs.includes(id.split('-')[0]));
   const rules = [
     [/^infNFe\/det\/prod\/(qCom|vUnCom|vProd|indTot)$/, 'I11-10 e W07-10 / test_moc'],
     [/^infNFe\/det\/imposto\/ICMS\/ICMS51\/(vICMSOp|vICMSDif|vICMS|pDif)$/, 'N16a, N16c e N17-10 / test_moc'],
     [/^infNFe\/det\/imposto\/ICMS\/ICMS(00|10|20|70)\/(vICMS|vBC|pICMS)$/, 'N17-20 / test_moc'],
     [/^infNFe\/det\/imposto\/(PIS\/PISAliq|COFINS\/COFINSAliq|IPI\/IPITrib)\/(vBC|[pv](IPI|COFINS|PIS))$/, 'percentual explícito / test_moc'],
     [/^infNFe\/total\/ICMSTot\/(vProd|vDesc|vSeg|vFrete|vOutro|vICMS|vST|vICMSDeson|vFCP|vFCPST|vFCPSTRet)$/, 'grupo W / test_moc'],
     [/^infNFe\/det\/imposto\/IBSCBS\/gIBSCBS\/(vBC|vIBS|gRedBC\/vRedBC(IBS|CBS)|g(IBSUF|IBSMun|CBS)\/([vp](IBSUF|IBSMun|CBS)|gRed\/p(RedAliq|AliqEfet)|gDif\/[vp]Dif|gDevTrib\/vDevTrib))$/, 'UB aritmético / test_independent e test_moc'],
     [/^infNFe\/emit\/(CRT|tpRegimeIBSCBS)$/, 'código declarado / nfe-regimes.test.js'],
     [/^protNFe\/infProt\/(chNFe|cStat|nProt|tpAmb)$/, 'protocolo / test_independent e test_sessions']
   ];
   const scope = rules.find(([pattern])=>pattern.test(key))?.[1] ?? 'leitura estrutural';

   records.push([key,revs.join(','),type,card,choice,label,key.startsWith('infNFe/det/')?'item':'nota',
    p.extracted?'passou em sonda sintética':'falhou',shown?'Fields renderizado':'revisar',
    group?'grupo':type.startsWith('TDec')?'sonda decimal 1.25':'sonda textual 001',
    matched?'visibilidade verificada no componente':'revisar versão ou escolha',
    p.additive?'permitida':'bloqueada','coverage.py + fiscalCoverage.mjs / '+key,p.injected?'sonda individual inserida em test_fiscal.invoice':p.fixture===undefined?'sem caso cruzado':'conferido em test_fiscal.invoice — '+p.fixture,results.join(' / '),cases.length,[...new Set(cases.map(id=>id.split('-')[0]))].join(','),scope + (cases.length?' / valor em amostra XSD':' / sem amostra XSD neste caminho')]);
  }
 }
 const cell=v=>'"'+String(v).replaceAll('"','""')+'"';
 fs.writeFileSync('../docs/3.11-matriz.csv',records.map(row=>row.map(cell).join(';')).join('\n')+'\n');
 if(!Object.values(counts).every(n=>n===counts.paths)) throw Error(JSON.stringify(counts));
 console.log(counts);
}finally{await app.close()}
