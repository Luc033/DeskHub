const assert = require('node:assert/strict');
const { randomUUID } = require('node:crypto');
const fs = require('node:fs');
const express = require('express');
const { once } = require('node:events');
const url = new URL(process.env.DATABASE_URL);
assert.equal(url.host, '127.0.0.1:55311');
assert.equal(url.pathname, '/fiscal311_test');
assert.equal(process.env.NFE_ANALYZER_URL, 'http://127.0.0.1:58311');
const db = require('../src/lib/prisma');
async function main() {
  const password = randomUUID(),
    email = randomUUID() + '@example.invalid';
  await db.user.create({
    data: {
      id: randomUUID(),
      name: 'Fiscal QA',
      email,
      password: await require('bcryptjs').hash(password, 10),
      role: 'admin',
    },
  });
  const app = express().use(express.json()).use(express.static(process.env.QA_DEPLOYED || process.env.QA_BASELINE || '../frontend/dist'));
  if(process.env.PERF) app.use(require('./reader.timing.cjs'));
  app.use('/api', require('../src/routers/routes'));
  const server = app.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const base = 'http://127.0.0.1:' + server.address().port;
  process.env.CORS_ORIGINS = base;
  const firefox = process.argv.includes('--firefox');
  const browser = await (
    await import('puppeteer')
  ).launch({
    headless: true,
    browser: firefox ? 'firefox' : 'chrome',
    executablePath: firefox
      ? process.env.FIREFOX_BIN
      : process.env.QA_CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe',
  });
  const p = await browser.newPage();
  const folder = firefox ? '../report/311/firefox/' : '../report/311/';
  fs.mkdirSync(folder, { recursive: true });
  const { zipSync, strToU8 } = require('fflate');
  const xml = fs
    .readFileSync('../nfe-analyzer/test_fiscal.py', 'utf8')
    .split('f"""')[1]
    .split('"""')[0]
    .replaceAll('{price}', '1.25')
    .replaceAll('{key}', '41261212ABC34501DE35550010000000011000000016');
  const models = require('./models311.cjs');
  fs.writeFileSync(folder + 'qa.zip', zipSync({
    'qa.xml': strToU8(models.invoice(xml)), 'cancelled.xml': strToU8(models.cancelled(xml)),
  }));
  const errors = [];
  p.on('pageerror', (e) => {
    errors.push(e.message);
    console.log(e.message.slice(0, 130));
  });
  p.on('response', (r) => {
    if (r.status() >= 400) console.log(r.status(), new URL(r.url()).pathname);
  });
  p.setDefaultTimeout(7500);
  await require('./viewport')(p, 1500, 940);
  const click = async (t) => {
    console.log('QA', t);
    const el = await p.waitForFunction(
      (t) =>
        [...document.querySelectorAll('button')].find(
          (b) =>
            b.offsetWidth &&
            !b.disabled &&
            (b.innerText.trim() === t ||
              (b.innerText.includes(t) && ['Análise em lote', 'Analisar lote', 'Leitura individual'].includes(t))),
        ),
      {},
      t,
    );
    await el.asElement().click();
  };
  try {
    await p.goto(base);
    await p.waitForSelector('input[type=email]');
    await p.type('input[type=email]', email);
    await p.type('input[type=password]', password);
    await p.keyboard.press('Enter');
    await click('Leitor NF-e');
    if(process.env.PERF)return await require('./reader.perf.cjs')({p,folder,xml,firefox});
    if(process.env.QA_INDIVIDUAL)return await require('./individual.browser.cjs')({p,folder,click,xml,errors,firefox});
    if (process.env.QA_ENTRY) return await require('./entry.browser.cjs')({p,folder,click,xml,errors,firefox});
    if (process.env.QA_A11Y) {
      const fixtures = {...JSON.parse(fs.readFileSync('../report/311/history.json')),
        ...JSON.parse(fs.readFileSync('../report/311/schema-fixtures.json'))};
      for(const [key,date] of [['p6v-55-1-base','01/12/2014'],['p8i2-65-3-base','01/12/2016'],['i103-55-3-rich','01/12/2026']]){
        const path=folder+key+'.xml';
        fs.writeFileSync(path,'<NFe xmlns="http://www.portalfiscal.inf.br/nfe">'+fixtures[key]+'</NFe>');
        await click('Leitura individual');
        await (await p.waitForSelector('input[accept^=".xml"]')).uploadFile(path);
        await p.waitForSelector('nav[aria-label="Leitor de NF-e"]');
        await p.select('select[aria-label="Nível de visualização"]','1');
        const text=await p.$eval('.nf',n=>n.innerText);
        assert.ok(text.includes(date),key+' emissão');
        if(key.startsWith('p8i2')){
          await click('Logística e financeiro');
          await click('Pagamentos');
          await p.waitForFunction(()=>document.querySelector('.fx-page').innerText.includes('100,00'));
        }
        await p.screenshot({path:folder+key+'.png'});
        await click('Voltar');
      }
    }
    const many = xml.replace(/<det nItem="1">[\s\S]*?<\/det>/, (det) =>
      Array.from({ length: 26 }, (_, i) =>
        det.replace('nItem="1"', 'nItem="' + (i + 1) + '"').replace('Amostra', 'Amostra ' + (i + 1)),
      ).join(''),
    );
    fs.writeFileSync(folder + 'many.xml', many);
    await click('Leitura individual');
    const metrics = { screens: [], uploads: 0, normalizations: 0 };
    p.on('request',r=>{if(r.url().endsWith('/nfe/normalize'))metrics.normalizations++});
    p.on('request', r => { if (r.url().endsWith('/workspace/import')) metrics.uploads++; });
    const started = performance.now();
    await (await p.waitForSelector('input[accept^=".xml"]')).uploadFile(folder + 'many.xml');
    await click('Itens (26)');
    metrics.open26ms = Math.round(performance.now()-started);
    assert.equal(await p.$$eval('.fx-products button', ns=>ns.length),26);
    await p.click('.fx-products button:last-child');
    await p.waitForFunction(()=>document.querySelector('.fx-right h3')?.innerText==='Amostra 26');
    await p.screenshot({ path: folder + 'item26.png' });
    await click('Filtros');
    await click('Crescente');
    await p.waitForFunction(()=>document.querySelector('.fx-products button span')?.innerText==='26');
    await p.type('input[aria-label="Pesquisar itens"]','Amostra 26');
    await p.waitForFunction(()=>document.querySelectorAll('.fx-products button').length===1);
    await click('XML do item');
    await p.waitForFunction(()=>document.querySelector('.fx-tree pre')?.innerText.includes('<det nItem="26"'));
    assert.ok(!(await p.$eval('.fx-tree pre',e=>e.innerText)).includes('<det nItem="25"'));
    await click('Voltar');
    await click('Análise em lote');
    const batchStart = performance.now();
    await (await p.waitForSelector('input[accept^=".zip"]')).uploadFile(folder + 'qa.zip');
    await click('Analisar');
    await click('Consultar registros');
    metrics.importQueryRenderMs = Math.round(performance.now()-batchStart);
    assert.equal(metrics.uploads, 1);
    const newPage = browser
      .waitForTarget((target) => target.type() === 'page' && target.url().includes('#fiscal/'), {
        timeout: 10000,
      })
      .then((target) => target.page());
    await (await p.waitForSelector('button[title="Abrir em nova aba"]')).click();
    const second = await newPage;
    await second.waitForSelector('nav[aria-label="Leitor de NF-e"]', { timeout: 10000 });
    await second.close();
    const audits = [];
    if (process.env.QA_A11Y) await p.addScriptTag({ path: '../report/311/qa-a11y/node_modules/axe-core/axe.min.js' });
    const capture = async (name) => {
      for (const [width, height] of [
        [1500, 940],
        [1280, 800],
        [390, 844],
      ]) {
        await require('./viewport')(p, width, height);
        for (const dark of [false, true]) {
          await p.evaluate((d) => document.body.classList.toggle('dark', d), dark);
          const overflow = await p.evaluate(async () => {
            await document.fonts.ready;
            await new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(done)));
            await Promise.allSettled(document.getAnimations().filter(a=>a.effect?.getTiming().iterations===1).map(a=>a.finished));
            return Math.max(0,...[...document.querySelectorAll('.nf')].filter(e=>e.offsetWidth).map(e=>e.scrollWidth-e.clientWidth));
          });
          assert.equal(overflow, 0, name + ' ' + width);
          if (name !== 'batch') await p.waitForFunction(() => {
            const nav = document.querySelector('nav[aria-label="Leitor de NF-e"]');
            const bar = nav.getBoundingClientRect();
            const active = nav.querySelector('[aria-pressed=true]').getBoundingClientRect();
            return active.left >= bar.left - 1 && active.right <= bar.right + 1;
          });
          if (process.env.QA_A11Y && width !== 1280) {
            const report=await p.evaluate(async()=>{
              const {violations,incomplete,passes}=await window.axe.run('.nf',{
                runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21a','wcag21aa']},
              });
              return {passed:passes.length,manual:incomplete.map(r=>({id:r.id,nodes:r.nodes.slice(0,3).map(n=>n.target)})),
                violations:violations.map(r=>({id:r.id,count:r.nodes.length,example:r.nodes[0].html,reason:r.nodes[0].failureSummary}))};
            });
            if(name==='batch'){
              report.headers=await p.evaluate(()=>{
                const table=document.querySelector('.nf table');
                const columns=[...table.tHead.rows[0].cells];
                const total=table.tFoot.querySelector('th[scope=row]');
                const cells=[...table.querySelectorAll('td')];
                const errors=cells.filter(cell=>{
                  const ids=cell.headers.split(' ').map(id=>document.getElementById(id));
                  const col=columns[cell.cellIndex];
                  return col.scope!=='col'||!col.innerText.trim()||!ids.includes(col)||
                    (cell.closest('tfoot') && !ids.includes(total));
                });
                return {columns:columns.map(c=>c.innerText.trim()),rows:table.tBodies[0].rows.length,
                  cells:cells.length,total:total.innerText,errors:errors.length};
              });
              assert.ok(report.headers.rows && !report.headers.errors && report.headers.total==='Total geral');
            }
            audits.push({name,width,dark,...report});
            fs.writeFileSync(folder+'axe.json',JSON.stringify(audits,null,2));
          }
          metrics.screens.push({name,width,dark,overflow});
          fs.writeFileSync(folder+'measurements.json',JSON.stringify(metrics,null,2));
          await p.screenshot({ path: folder + name + '-' + width + (dark ? '-dark' : '') + '.png' });
        }
      }
      await p.evaluate(() => document.body.classList.remove('dark'));
      await require('./viewport')(p, 1500, 940);
    };
    await click('Abrir');
    const copyKey = await p.waitForSelector('button[aria-label="Copiar chave"]');
    await p.evaluate(()=>Object.defineProperty(navigator,'clipboard',{configurable:true,
      value:{writeText:async text=>{window.qaCopied=text}}}) && true);
    await copyKey.focus();
    await p.keyboard.press('Enter');
    await p.waitForFunction(()=>window.qaCopied==='41261212ABC34501DE35550010000000011000000016');
    await p.evaluate(()=>{delete navigator.clipboard;delete window.qaCopied});
    for (const t of ['Dados da NF-e', 'Partes', 'Totais e Impostos', 'Detalhamento dos Itens']) {
      const tab = await p.waitForFunction(label => [...document.querySelectorAll('nav[aria-label="Leitor de NF-e"] button')].find(el=>el.innerText.trim()===label),{},t);
      await p.keyboard.press('Tab');
      assert.ok(await tab.evaluate(el=>el===document.activeElement && el.matches(':focus-visible')), t);
      await p.keyboard.press('Enter');
      await p.waitForFunction(el=>document.activeElement===el && el.getAttribute('aria-pressed')==='true',{},tab);
      await p.screenshot({ path: folder + t + '.png' });
      await capture(t);
      if(t==='Partes'){
        await p.evaluate(()=>Object.defineProperty(navigator,'clipboard',{configurable:true,
          value:{writeText:async text=>{window.qaAddress=text}}}) && true);
        const address = await p.waitForSelector('button[aria-label="Copiar endereço completo"]',{visible:true});
        await address.focus();
        await p.keyboard.press('Enter');
        await p.waitForFunction(()=>typeof window.qaAddress==='string');
        assert.equal(await p.evaluate(()=>window.qaAddress),'Rua Teste, 12, Sala 3, Centro, Curitiba, PR, 80000000, Brasil');
        await p.evaluate(()=>{delete navigator.clipboard;delete window.qaAddress});
      }
      await click('Completa');
      await click('Simplificada');
      await tab.asElement().focus();
    }
    await click('Expandir itens');
    const summary = await p.waitForFunction(() =>
      [...document.querySelectorAll('.nf-inline summary')].find((el) =>
        el.innerText.includes('Informações adicionais'),
      ),
    );
    await summary.asElement().click();
    await click('Visualizar XML do item');
    assert.ok((await p.evaluate(() => document.body.innerText)).includes('<det nItem'));
    await click('Voltar');
    await click('Modelos de análise');
    await p.waitForSelector('dialog[open] input[placeholder="Nome do modelo"]');
    await p.screenshot({ path: folder + 'models.png' });
    const results=[];
    for (let i = 0; i < 15; i++) {
      if (i) await click('Modelos de análise');
      await p.waitForSelector('dialog[open] button.flex-col');
      const options = await p.$$('dialog[open] button.flex-col');
      const chosen = options[options.length - 15 + i];
      const response = p.waitForResponse((r) => r.url().endsWith('/workspace/query'));
      await chosen.click();
      await click('Analisar');
      const r = await response;
      assert.equal(r.status(), 200, 'Modelo ' + i + ' ' + (r.ok() ? '' : await r.text()));
      const data=await r.json();
      models.verify(i,data);
      results.push({index:i+1,keys:data.rows[0]._key,totals:data.totals});
      fs.writeFileSync(folder+'models.json',JSON.stringify(results,null,2));
    }
    await click('Modelos de análise');
    await p.waitForSelector('dialog input[placeholder="Nome do modelo"]');
    await p.type('dialog input[placeholder="Nome do modelo"]', ' QA');
    const saved = p.waitForResponse(
      (r) => r.request().method() === 'POST' && r.url().endsWith('/workspace/models'),
    );
    await click('Salvar cópia personalizada');
    assert.equal((await saved).status(), 201);
    await p.waitForSelector('dialog', { hidden: true });
    fs.writeFileSync(
      folder + 'partial.zip',
      zipSync({ 'qa.xml': strToU8(xml), 'bad.xml': strToU8('invalid') }),
    );
    await (await p.waitForSelector('input[accept^=".zip"]')).uploadFile(folder + 'partial.zip');
    await click('Usar novo lote');
    await p.waitForSelector('dialog', { hidden: true });
    await click('Notas fiscais');
    await click('Analisar');
    await p.waitForSelector('button[title="Pesquisar"]');
    await p.screenshot({ path: folder + 'batch.png' });
    await capture('batch');
    assert.ok(await p.evaluate(()=>[...document.querySelectorAll('.nf table')].every(table=>{
      const columns=table.querySelectorAll('thead th[scope=col]').length;
      return columns>0 && [...table.querySelectorAll('tbody tr,tfoot tr')].every(row=>row.cells.length===columns);
    })), 'Cabeçalhos e células do lote');
    if(process.env.PERF)return await require('./reader.perf.cjs')({p,folder,xml,firefox});
    if(process.env.QA_INDIVIDUAL)return await require('./individual.browser.cjs')({p,folder,click,xml,errors,firefox});
    if (process.env.QA_ENTRY) return await require('./entry.browser.cjs')({p,folder,click,xml,errors,firefox});
    if (process.env.QA_A11Y) {
      assert.equal(audits.length,20);
      assert.ok(audits.every(a=>!a.violations.length),'Verificar axe.json');
    }
    assert.equal(metrics.uploads,2);
    assert.equal(metrics.normalizations,1);
    assert.deepEqual(metrics.screens.filter(s=>s.overflow>2),[]);
    if (firefox) {
      assert.deepEqual(errors, []);
      console.log('QA Firefox OK (sem download CDP)');
      return;
    }
    const cdp = await p.createCDPSession();
    await cdp.send('Browser.setDownloadBehavior', {
      behavior: 'allow',
      downloadPath: require('node:path').resolve(folder),
    });
    for (const format of ['json', 'csv', 'txt', 'xlsx', 'pdf']) {
      if (!(await p.$('.nf-menu'))) await click('Exportar');
      await click(format.toUpperCase());
      const response = p.waitForResponse((r) => r.url().endsWith('/workspace/export'));
      await click('Exportar resultado parcial');
      const r = await response;
      assert.equal(r.status(), 200);
      assert.ok(r.headers()['content-disposition'].includes('analise_parcial.' + format));
      const body = await r.buffer();
      if (format === 'json') assert.equal(JSON.parse(body)[0].count, 1);
      if (format === 'xlsx') {
        const sheet = require('fflate').unzipSync(body)['xl/worksheets/sheet1.xml'];
        assert.match(Buffer.from(sheet).toString(), /XMLs ilegíveis: 1/);
      }
      if (format === 'pdf') assert.equal(body.subarray(0, 4).toString(), '%PDF');
      await p.waitForSelector('dialog', { hidden: true });
    }
    assert.deepEqual(errors, []);
    console.log('QA OK');
  } catch (e) {
    console.log((await p.evaluate(() => document.body.innerText)).slice(-460));
    await p.screenshot({ path: folder + 'erro.png' });
    throw e;
  } finally {
    await browser.close();
    server.close();
    await db.$disconnect();
  }
}
main().then(
  () => process.exit(0),
  (e) => {
    console.error(e.stack.split('\n').slice(0,5).join('\n'));
    process.exit(1);
  },
);
