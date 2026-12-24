const {once}=require('node:events');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const dir='../report/311/';
async function run(){
  const server=require('express')().use(require('express').static(dir+'screen')).listen(0,'127.0.0.1');
  await once(server,'listening');
  const links=[];
  try{
    for(const browser of ['chrome','firefox']){
      const b=await (await import('puppeteer')).launch({browser,executablePath:browser==='chrome'?process.env.CHROME_BIN:process.env.FIREFOX_BIN});
      try{
        const p=await b.newPage();
        await p.goto('http://127.0.0.1:'+server.address().port+'/tests/reader.html?batch');
        await p.waitForSelector('tfoot th');
        for(const width of [1500,390]){
          await require('./viewport')(p,width,844);
          for(const dark of [false,true]){
            const cells=await p.evaluate(async dark=>{
              document.body.classList.toggle('dark',dark);
              await document.fonts.ready;
              const table=document.querySelector('table');
              table.scrollIntoView({block:'center'});
              await new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(done)));
              await Promise.allSettled(document.getAnimations().filter(a=>a instanceof CSSTransition).map(a=>a.finished));
              return [...table.querySelectorAll('td')].map(td=>[td.innerText.trim(),...td.headers.split(' ').map(id=>document.getElementById(id).innerText.trim())]);
            },dark);
            assert.equal(cells.length,8);
            assert.equal(cells[0][1],'Número da nota');
            assert.equal(cells[3][1],cells[0][1]);
            assert.equal(cells[2][1],'Ações');
            assert.equal(cells[5][1],'Ações');
            assert.deepEqual(cells[7],['R$ 250,00','Total geral',cells[1][1]]);
            assert.equal(cells[4][1],cells[1][1]);
            const id=browser+'-'+width+(dark?'-dark':'-light');
            const file='table-'+id+'.png';
            await p.screenshot({path:dir+file});
            links.push('<figure><figcaption>'+id+'</figcaption><a href="'+file+'"><img src="'+file+'"></a></figure>');
            fs.writeFileSync(dir+id+'.json',JSON.stringify(cells));
          }
        }
      }finally{await b.close()}
    }
    fs.writeFileSync(dir+'tables.html','<!doctype html><meta charset="utf-8"><title>DeskHub · Conferência</title><style>body{display:grid;grid-template-columns:2fr 2fr 1fr 1fr;gap:6px;font:14px system-ui}figure{margin:0}img{width:100%}</style>'+links.join(''));
    const b=await (await import('puppeteer')).launch({executablePath:process.env.CHROME_BIN});
    try{
      const p=await b.newPage();
      await p.setViewport({width:1480,height:640});
      await p.goto(require('node:url').pathToFileURL(dir+'tables.html').href);
      await p.screenshot({path:dir+'tables.png',fullPage:true});
    }finally{await b.close()}
  }finally{server.close()}
}
run().catch(e=>{console.error(e);process.exitCode=1});
