const fs = require('node:fs');
const {pathToFileURL} = require('node:url');
const complete = process.argv.includes('--complete');
const dir = '../report/311/'+(complete?'expanded-complete/':'expanded/');
const rows = JSON.parse(fs.readFileSync(dir+'results.json'));
const names = [...new Set(rows.filter(r=>r.dark).map(r=>r.name))];
const variants = {base:'Padrão',rich:'Tributos combinados',mono:'Monofasia',diferimento:'Diferimento',st:'Substituição tributária',isento:'Isenção',quantidade:'Por quantidade',exterior:'Exterior'};
const buttons = names.map(name=>'<option value="'+name+'">'+variants[name.split('-').pop()]+' · '+name+'</option>').join('');
const file = dir+'index.html';
fs.writeFileSync(file,`<!doctype html><html lang="pt-BR"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>DeskHub · Revisão de itens</title>
<style>body{font:16px system-ui;margin:0;background:#edf3f5;color:#132435}header{background:white;padding:16px;position:sticky;top:0}select{font:inherit;padding:6px;border-radius:6px;margin:5px}main{display:grid;gap:10px;justify-items:center}img{width:100%;display:block}a{max-width:100%}small{display:block}</style>
<header><strong>DeskHub 3.11.0 · Itens expandidos · ${complete?"Completa":"Simplificada"}</strong>
<label>Caso <select id="variant">${buttons}</select></label>
<label>Largura <select id="width"><option>1500</option><option>390</option></select></label>
<label>Tema <select id="theme"><option value="">Claro</option><option value="-dark">Escuro</option></select></label>
<small>Selecione a imagem para conferir em tamanho original. Dados sintéticos.</small></header><main></main>
<script>
const controls=[...document.querySelectorAll('select')], grid=document.querySelector('main');
function display(){
 const [id,width,theme]=controls.map(c=>c.value);
 const all=location.search==='?all';
 grid.replaceChildren();
 if(all){document.querySelector('header').hidden=true;grid.style.gridTemplateColumns='repeat(5,1fr)'}
 for(const name of all ? [...controls[0].options].map(o=>o.value) : [id]){
  const link=document.createElement('a'), img=new Image();
  img.alt='Detalhes de item '+name;
  link.href=img.src=name+'-'+width+theme+'.png';
  link.append(img);grid.append(link);
 }
}
controls.forEach(c=>c.onchange=display);display()
</script></html>`);
(async()=>{
 const browser=await require('puppeteer').launch({executablePath:process.env.CHROME_BIN,headless:true});
 try{
  const p=await browser.newPage();
  await p.goto(pathToFileURL(file).href+'?all');
  for(const width of ['1500','390']){
   await p.setViewport({width:width==='1500'?1520:690,height:800});
   await p.select('#width',width);
   for(const theme of ['','-dark']){
    await p.select('#theme',theme);
    await p.evaluate(()=>Promise.all([...document.images].map(i=>i.decode())));
    await p.screenshot({path:dir+'grid-'+width+theme+'.png',fullPage:true});
   }
  }
 }finally{await browser.close()}
})();
