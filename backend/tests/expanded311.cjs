const assert=require('node:assert/strict');
const fs=require('node:fs');
const {once}=require('node:events');
const express=require('express');
const dir='../report/311/';
async function run(){
 const server=express().use(express.static(dir+'screen')).listen(0,'127.0.0.1');
 await once(server,'listening');
 const browser=await require('puppeteer').launch({executablePath:process.env.CHROME_BIN,headless:true});
 try{
 const p=await browser.newPage(),errors=[];
 p.on('pageerror',e=>errors.push(e.message));
 const url='http://127.0.0.1:'+server.address().port+'/tests/reader.html';
 const names=Object.keys(JSON.parse(fs.readFileSync(dir+'reader-cases.json','utf8').replace(/^\uFEFF/,'')));
 const metrics=[];
 const complete=process.argv.includes('--complete');
 const output=dir+(complete?'expanded-complete/':'expanded/');
 fs.mkdirSync(output,{recursive:true});
 for(const name of names){
   await p.setViewport({width:1500,height:940});
   await p.goto(url+'?case='+name+'#'+name);
   await p.waitForSelector('.nf nav button');
   {
     if(complete)await p.evaluate(()=>{
       const button=[...document.querySelectorAll('.nf button')].find(b=>b.textContent.trim()==='Completa');
       button.click();
     });
     await p.$eval('.nf nav',nav=>nav.children[3].click());
     if(complete) assert.ok(await p.evaluate(()=>[...document.querySelectorAll('.nf button[aria-pressed="true"]')].some(b=>b.textContent.trim()==='Completa')));
     await p.waitForSelector('button[aria-label="Detalhar item 1"]');
     await p.click('button[aria-label="Detalhar item 1"]');
   }
   await p.waitForSelector('.nf-inline');
   const sections=await p.evaluate(()=>{
     const list=[...document.querySelectorAll('.nf-inline details')];
     for(const el of list)if(!el.open)el.querySelector('summary').click();
     return list.length;
   });
   assert.equal(sections,12,name);
   const photo=name.startsWith('i103-55-3-')||name==='p6v-55-1-base'||name==='p8i2-65-3-base';
   for(const width of photo?[1500,390]:[1500]){
    await p.setViewport({width,height:940});
    for(const dark of photo?[false,true]:[false]){
     const data=await p.evaluate(async dark=>{
       document.body.classList.toggle('dark',dark);
       await document.fonts.ready;
       await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));
       const item=document.querySelector('.nf-inline');
       const list=[...item.querySelectorAll('details')];
       const scroll=item.closest('.nf-scroll');
       scroll.scrollLeft=scroll.scrollWidth;
       const bounds=item.getBoundingClientRect();
       const checks=item.querySelector('.nf-check-label')?.closest('.nf-scroll');
       if (checks && innerWidth <= 650 && checks.scrollWidth > checks.clientWidth + 1) throw Error('Conferência cortada');
       const outside=bounds.left < -1 || bounds.right > innerWidth+1;
       scroll.scrollLeft=0;
       return {outside,open:list.filter(el=>el.open&&el.offsetHeight).length,overflow:document.documentElement.scrollWidth-innerWidth,
         clipped:list.filter(el=>el.scrollWidth>el.clientWidth+1).map(el=>el.querySelector('summary').innerText),
         text:item.innerText};
     },dark);
     const expected={mono:'10,00',st:'9,00',isento:'18,00',quantidade:'5,00',diferimento:'4,50',rich:'1,80'}[name.split('-').pop()];
     if(expected)assert.ok(data.text.includes(expected),name+' '+expected);
     assert.equal(data.open,12);
     delete data.text;
     metrics.push({name,width,dark,...data});
     if(photo)await p.screenshot({path:output+name+'-'+width+(dark?'-dark':'')+'.png',fullPage:true});
    }
   }
   fs.writeFileSync(output+'results.json',JSON.stringify(metrics));
 }
 assert.deepEqual(errors,[]);
 const bad=metrics.filter(x=>x.outside||x.overflow>1||x.clipped.length);
 console.log(names.length,metrics.length,bad.length,bad.slice(0,2));assert.equal(bad.length,0);
 }finally{await browser.close();server.close()}
}
run().catch(e=>{console.error(e);process.exitCode=1})
