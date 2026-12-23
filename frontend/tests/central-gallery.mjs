import {createServer} from 'vite'
import assert from 'node:assert/strict'
import {createRequire} from 'node:module'
const {chromium}=createRequire(import.meta.url)(process.env.PW_QA)
const vite=await createServer({server:{host:'127.0.0.1',port:5189},plugins:[{name:'central-test',configureServer(server){
server.middlewares.use('/gallery',async(_req,res)=>{
res.setHeader('Content-Type','text/html')
res.end(await server.transformIndexHtml('/gallery','<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"/></head><body><div id="root"></div><script type="module" src="/tests/central-fixture.jsx"></script></body></html>'))
})
}}]})
await vite.listen()
const browser=await chromium.launch({executablePath:process.env.CHROME_BIN,headless:true})
try{
const page=await browser.newPage({viewport:{width:1180,height:820}})
page.setDefaultTimeout(60000)
const errors=[]
page.on('pageerror', e=>errors.push(e.message))
await page.goto(vite.resolvedUrls.local[0]+'gallery')
await page.waitForSelector('.dh-dot',{timeout:60000})
const triggers=page.locator('.dh-bot')
const count=await triggers.count()
const first=triggers.first()
assert.equal(await first.locator('.dh-dot').count(),0)
assert.equal(count,20)
const dots=page.locator('.dh-dot')
await page.emulateMedia({reducedMotion:'no-preference'})
const motion=await dots.evaluateAll(nodes=>nodes.map(dot=>{
 const svg=dot.querySelector('svg')
 return {state:dot.closest('.dh-bot').dataset.runState,width:parseFloat(getComputedStyle(svg).width),names:dot.getAnimations({subtree:true}).length}
}))
console.log(motion)
assert.equal(new Set(motion.map(x=>x.state)).size,19)
assert.ok(motion.every(x=>Math.round(x.width)===(x.state==='running'?18:17) && (x.names||x.state==='completed')))
assert.ok(await dots.evaluateAll(nodes=>nodes.every(dot=>dot.offsetWidth===24&&dot.offsetHeight===24)))
const pending=page.locator('[data-run-state=pending] .dh-motion')
assert.deepEqual(await pending.locator('path:not(.break)').evaluateAll(paths=>paths.map(p=>p.getAttribute('d'))),await page.locator('[data-run-state=linked] .dh-motion path').evaluateAll(paths=>paths.map(p=>p.getAttribute('d'))))
assert.ok(await pending.locator('.break').evaluate(el=>el.getAnimations().length===2))
assert.ok(await pending.locator('.break').evaluate(path=>{
 const start=path.getPointAtLength(0)
 const end=path.getPointAtLength(path.getTotalLength())
 return end.x>start.x && Math.abs((end.x-start.x)-(end.y-start.y))<0.01
}))
const cards=await triggers.evaluateAll(nodes=>nodes.map(button=>{
 const clone=button.cloneNode(true)
 clone.querySelectorAll('[style]').forEach(el=>el.removeAttribute('style'))
 const svg=button.querySelector('.dh-motion')
 const tracks=svg?.getAnimations({subtree:true}).map(({effect})=>({
   index:[...svg.querySelectorAll('*')].indexOf(effect.target),
   frames:effect.getKeyframes().map(({computedOffset,...frame})=>frame),
   timing:effect.getTiming()
 }))
 return {label:button.parentElement.previousElementSibling.innerText,html:clone.outerHTML,tracks}
}))
if(process.env.MOTION_EXPORT) await (await import('node:fs/promises')).writeFile(process.env.MOTION_EXPORT,JSON.stringify(cards))
const cdp=await page.context().newCDPSession(page)
await cdp.send('Performance.enable')
const metrics=async()=>Object.fromEntries((await cdp.send('Performance.getMetrics')).metrics.map(m=>[m.name,m.value]))
await page.waitForTimeout(500)
const start=await metrics()
await page.waitForTimeout(2000)
const end=await metrics()
console.log('19 ícones, 2s: layouts',end.LayoutCount-start.LayoutCount,'task ms',Math.round(1000*(end.TaskDuration-start.TaskDuration)))
await page.evaluate(()=>{
 const input=document.createElement('textarea')
 input.style='position:fixed;bottom:0;right:0'
 document.body.append(input)
 input.focus()
})
const latencies=[]
for(let i=0;i<30;i++){
 const t=performance.now()
 await page.keyboard.press('a')
 await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>r())))
 latencies.push(performance.now()-t)
}
assert.equal(await page.locator('textarea').inputValue(),'a'.repeat(30))
await page.locator('textarea').evaluate(el=>el.remove())
console.log('Tecla até frame (ms), mediana',Math.round(latencies.sort((a,b)=>a-b)[15]))
for(const state of ['static','waiting','confirm','limit','linked']){
 await triggers.evaluateAll((buttons,state)=>buttons.forEach(b=>b.toggleAttribute('data-paused',b.dataset.runState!==state)),state)
 await page.waitForTimeout(200)
 const a=await metrics()
 await page.waitForTimeout(1200)
 const b=await metrics()
 console.log(state,'layouts',b.LayoutCount-a.LayoutCount,'task ms',Math.round(1000*(b.TaskDuration-a.TaskDuration)))
}
await triggers.evaluateAll(buttons=>buttons.forEach(b=>b.removeAttribute('data-paused')))
await cdp.detach()
await page.setViewportSize({width:1180,height:220})
await page.waitForSelector('[data-run-state=waiting][data-paused]',{state:'attached'})
assert.equal(await page.locator('[data-run-state=waiting] .hand').evaluate(el=>el.getAnimations()[0].playState),'paused')
await page.setViewportSize({width:1180,height:820})
for(const theme of ['claro','escuro']){
 await page.evaluate(d=>document.documentElement.classList.toggle('dark',d),theme==='escuro')
 await page.waitForTimeout(450)
 await page.screenshot({path:process.env.EVIDENCE+'/indicadores-'+theme+'.png',fullPage:true})
}
const panel=page.locator('.dh-central')
for(const trigger of await triggers.all()){
 const state=await trigger.getAttribute('data-run-state')
 await trigger.click()
 await panel.waitFor()
 const badges=panel.locator('.dh-current')
 assert.equal(await badges.count(),state==='timeout'?2:state?1:0)
 for(const badge of await badges.all()){
   const status=await badge.getAttribute('data-run-state')
   const source=page.locator('.dh-bot[data-run-state="'+status+'"] .dh-dot')
   assert.equal(await badge.locator('svg').evaluate(el=>el.outerHTML),await source.locator('svg').evaluate(el=>el.outerHTML))
   assert.equal(await badge.getAttribute('data-tone'),await source.getAttribute('data-tone'))
   if(status!=='completed')assert.ok(await badge.evaluate(el=>el.getAnimations({subtree:true}).length))
   if(status==='waiting'){
     await badge.evaluate(el=>el.style.transform='translateY(-300vh)')
     await page.waitForFunction(()=>document.querySelector('.dh-current .hand').getAnimations()[0].playState==='paused')
     await badge.evaluate(el=>el.style.transform='')
     await page.waitForFunction(()=>document.querySelector('.dh-current .hand').getAnimations()[0].playState==='running')
   }
 }
 await page.keyboard.press('Escape')
 await panel.waitFor({state:'hidden'})
}
console.log('Dropdown: ícones, cores e pausa por visibilidade OK')
const area=page.locator('.dh-bot[data-run-state="timeout"]').first()
await area.locator('.dh-dot').hover()
await page.getByRole('tooltip').waitFor()
assert.equal(await page.getByRole('tooltip').innerText(),'Expirada')
await page.screenshot({path:process.env.EVIDENCE+'/tooltip.png',fullPage:true})
await area.locator('.dh-dot').click()
const menu=page.locator('.dh-central')
await menu.waitFor()
await menu.locator('summary').click()
const content=await menu.innerText()
for(const str of ['Vínculo pendente','Tempo esgotado','Recalcular','Nenhuma automação manual disponível.','Duração - 148 ms','Bloco - Consultar Hub - Mensagem (Título, Conteúdo)','Variáveis vinculadas - titulo','Desvincular'])assert.ok(content.includes(str),str)
assert.ok(!content.includes('stack trace'))
await page.screenshot({path:process.env.EVIDENCE+'/detalhes.png',fullPage:true})
await page.keyboard.press('Escape')
await menu.waitFor({state:'hidden'})
assert.ok(await area.evaluate(b=>document.activeElement===b))
await page.keyboard.press('Enter')
await menu.waitFor()
await page.keyboard.press('Escape')
const original=await first.elementHandle()
const box=await first.boundingBox()
for(const state of [...motion.map(x=>x.state),'']){
 await page.evaluate(s=>window.previewState(s),state)
 await page.waitForFunction(s=>(document.querySelector('.dh-bot').dataset.runState||'')===s,state)
 assert.ok(await original.evaluate(el=>el===document.querySelector('.dh-bot')))
 assert.deepEqual(await first.boundingBox(),box)
}
await page.emulateMedia({reducedMotion:'reduce'})
await page.waitForFunction(()=>[...document.querySelectorAll('.dh-dot')].every(dot=>!dot.getAnimations({subtree:true}).length),null,{timeout:2000})
assert.equal(await dots.evaluateAll(nodes=>nodes.filter(s=>s.getAnimations({subtree:true}).length).length),0)
for(const width of [320,390,768,1100,1440]){
 await page.setViewportSize({width,height:800})
 const dims=await triggers.evaluateAll(nodes=>nodes.map(el=>[el.offsetWidth,el.offsetHeight]))
 assert.equal(new Set(dims.map(x=>x.join())).size,1)
 await area.click()
 await menu.waitFor()
 await page.waitForTimeout(100)
 assert.equal(await menu.locator('.dh-current').evaluateAll(nodes=>nodes.flatMap(el=>el.getAnimations({subtree:true})).length),0)
 await menu.locator('summary').click()
 assert.ok(await menu.evaluate(el=>{
   el.querySelector('details div').append(' Entrada · '+ 'x'.repeat(300))
   return el.scrollWidth<=el.clientWidth
 }))
 const r=await menu.boundingBox()
 assert.ok(r.x>=0 && r.x+r.width<=width && r.y>=0 && r.y+r.height<=800)
 await page.keyboard.press('Escape')
}
assert.equal(await page.evaluate(()=>window.invoked),0)
console.log(count,'variantes validadas')
await page.setViewportSize({width:900,height:680})
await page.evaluate(()=>window.previewEditor())
const variable=page.locator('.dh-variable')
await variable.hover()
const preview=page.getByRole('tooltip')
await preview.waitFor({timeout:5000})
await page.waitForTimeout(200)
const bounds=await preview.boundingBox()
await page.mouse.move(bounds.x+45,bounds.y+40,{steps:12})
await page.waitForTimeout(400)
await page.mouse.wheel(0,2200)
await page.waitForFunction(()=>document.querySelector('[role=tooltip]')?.scrollTop>0,null,{timeout:3000})
await page.screenshot({path:process.env.EVIDENCE+'/previa-rolavel.png'})
await page.mouse.move(800,600)
await preview.waitFor({state:'hidden',timeout:3000})
assert.deepEqual(errors,[])
console.log('Rolagem da prévia validada')
}finally{await browser.close();await vite.close()}
