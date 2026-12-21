const test = require('node:test');
const assert = require('node:assert/strict');
const { randomUUID } = require('node:crypto');
const express = require('express');
const path = require('node:path');
const dbUrl = new URL(process.env.DATABASE_URL);
assert.equal(dbUrl.hostname, '127.0.0.1');
assert.equal(dbUrl.pathname, '/deskhub_test');
process.env.JWT_SECRET = randomUUID();
process.env.REFRESH_SECRET = randomUUID();
const db = require('../src/lib/prisma');
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
test('editores e consulta cadastral no formulário real', async (t) => {
  const app = express(),
    id = randomUUID();
  const data = {
    razao_social: 'Horizonte Tecnologia e Serviços Digitais ' + 'Soluções'.repeat(20),
    nome_fantasia: 'Horizonte • Exemplo',
    descricao_situacao_cadastral: 'Ativa',
    capital_social: 0,
    porte: 'Pequeno porte',
    data_inicio_atividade: '2025-03-09',
    qsa: [{ nome_socio: 'Sócia fictícia', cpf: '***123***' }],
    regime_tributario: [{ ano: 2024, forma: 'Exemplo' }],
    opcao_pelo_mei: false,
    opcao_pelo_simples: null,
    cnae_fiscal: 6201501,
    cnaes_secundarios: [{ codigo: 6202300, descricao: 'Sistemas' }],
    logradouro: 'Avenida de Teste',
    cep: '01000000',
    numero: '09',
    municipio: 'Cidade modelo',
    uf: 'SP',
    ddd_telefone_1: '11900000000',
    adicional: { codigo: 0, lista: [], texto: '<b>literal</b>' },
  };
  let calls = 0;
  app.use(express.json(), express.static(path.resolve(__dirname, '../../frontend/dist')));
  app.post('/api/cnpj/lookup', require('../src/middlewares/auth'), async (req, res) => {
    const { cnpj } = req.body;
    calls++;
    if (calls === 3 || calls === 4) await wait(1500);
    if (calls === 1) {
      await wait(550);
      return res.status(503).json({ code: 'UNAVAILABLE' });
    }
    const snap = await db.cnpjSnapshot.create({
      data: {
        userId: id,
        cnpj,
        payload: { cnpj, ...data },
        fetchedAt: new Date(cnpj === '12ABC34501DE35' ? '2026-12-18T00:04:34Z' : '2026-09-02T03:05:06Z'),
      },
    });
    res.json({ cnpj, companyName: data.razao_social, snapshotId: snap.id });
  });
  app.use('/api', require('../src/routers/routes'));
  const server = app.listen(0, '127.0.0.1');
  let browser;
  t.after(async () => {
    server.close();
    server.closeAllConnections();
    try {
      await browser?.close();
    } finally {
      try {
        for (const model of ['attendance', 'emoji', 'dailyKpi'])
          await db[model].deleteMany({ where: { userId: id } });
        await db.user.deleteMany({ where: { id } });
      } finally {
        await db.$disconnect();
      }
    }
  });
  await require('events').once(server, 'listening');
  const url = 'http://127.0.0.1:' + server.address().port;
  await db.user.create({
    data: { id, name: 'Homologação', email: id + '@example.invalid', password: '!' },
  });
  browser = await require('puppeteer').launch({
    executablePath: process.env.CHROME_BIN || '/usr/bin/chromium',
    args: process.env.CHROME_TEST_ARGS?.split(' ') ?? [],
  });

  await browser.defaultBrowserContext().overridePermissions(url, ['clipboard-read', 'clipboard-write']);
  const p = await browser.newPage();
  p.setDefaultTimeout(Number(process.env.DESKHUB_UI_TIMEOUT || 6500));
  const errors = [],
    external = [];
  p.on('pageerror', (e) => errors.push(e.message));
  await p.setRequestInterception(true);
  p.on('request', (req) => {
    if (req.url().startsWith('https:')) {
      if (/brasilapi|imgur/.test(req.url())) external.push(req.url());
      return req.abort();
    }
    return req.continue();
  });
  const set = async (width, height, dark = false) => {
    await p.setViewport({ width, height });
    await p.evaluate((d) => document.documentElement.classList.toggle('dark', d), dark);
    await wait(150);
  };
  const shot = async (name) => {
    if (await p.$('dialog[aria-labelledby="company-title"] footer')) {
      const footer = await p.$eval('dialog footer', (el) => {
        const label = el.querySelector('p').getBoundingClientRect();
        const button = el.querySelector('button').getBoundingClientRect();
        return {
          text: el.textContent.trim(),
          aligned: label.height <= 17 && label.right < button.left && button.right <= innerWidth,
        };
      });
      const timestamp = name === '13-complemento' ? '02/09/2026 às 00:05:06' : '17/12/2026 às 21:04:34';
      assert.equal(footer.text, 'Última consulta: ' + timestamp + 'Fechar');
      assert.ok(footer.aligned, name);
    }
    if (process.env.SHOTS334)
      await p.screenshot({ path: path.join(process.env.SHOTS334, name + '.png') });
  };
  const click = async (label) => {
    const btn = await p.waitForFunction(
      (s) => [...document.querySelectorAll('button')].find((b) => b.innerText.trim() === s),
      {},
      label,
    );
    await btn.evaluate((b) => b.click());
  };
  const press = async (key, shift = false) => {
    await p.keyboard.down('Control');
    if (shift) await p.keyboard.down('Shift');
    await p.keyboard.press(key);
    if (shift) await p.keyboard.up('Shift');
    await p.keyboard.up('Control');
  };
  const form = async () => {
    const pending=await p.evaluate((id)=>{
      const key=Object.keys(localStorage).find(key=>key.startsWith('deskhub:attendance-draft:v3:'+id+':'))
      return key?JSON.parse(localStorage.getItem(key)).form:null
    },id)
    return pending??db.attendance.findFirstOrThrow({where:{userId:id,status:'in_progress'},orderBy:{number:'desc'}})
  }
  const field = 'input[aria-label=CNPJ]',
    copy = '[aria-label="Copiar CNPJ formatado"]';
  const text = '#tratativa-textarea',
    notes = '#anotacoes-textarea';
  const action = (name, label = 'tratativa') => p.click('[aria-label="' + name + ' — ' + label + '"]');
  const token = await require('../src/lib/sessions').issue(id);
  await require('./browserSession').signIn(p,url,token);
  await p.goto(url);
  await set(1366, 768);
  await click('Atendimentos');
  await p.waitForSelector('.dh-collapsed');
  await verifyDailyCards(p, id, click);
  await click('Novo');
  await p.waitForSelector(text);
  await shot('01-vazio');
  const implicit = await p.evaluate(() => {
    let submits = 0;
    const form = document.querySelector('#attendance-form');
    const controller = new AbortController();
    form.addEventListener('submit', e => {
      e.preventDefault();
      e.stopImmediatePropagation();
      submits++;
    }, {capture:true,signal:controller.signal});
    window.readImplicit = () => { controller.abort(); return submits; };
    return [...form.querySelectorAll('input')].filter(el => el.type === 'text').map(el => el.placeholder);
  });
  for (const placeholder of implicit) {
    await p.focus('#attendance-form input[placeholder="' + placeholder + '"]');
    await p.keyboard.press('Enter');
  }
  assert.equal(implicit.length,4);
  assert.equal(await p.evaluate(() => window.readImplicit()), 0, 'Enter não deve enviar o atendimento');
  assert.ok(await p.$eval(copy, (b) => b.disabled));
  await p.focus(field);
  await p.keyboard.type('00345');
  await p.click(copy);
  assert.equal(await p.evaluate(() => navigator.clipboard.readText()), '00.345');
  await shot('02-invalido');
  await p.evaluate(() => {
    Object.defineProperty(navigator, 'clipboard', { configurable: true, value: undefined });
    document.execCommand = () => false;
  });
  await p.click(copy);
  await p.waitForFunction(() => document.body.innerText.includes('Não foi possível copiar'));
  await p.evaluate(() => {
    delete navigator.clipboard;
    delete document.execCommand;
  });
  assert.equal(calls, 0);

  await p.focus(field);
  await press('a');
  await p.keyboard.type('12abc34501de35');
  await p.waitForFunction(()=>[...document.querySelectorAll('.dh-loading[role=status]')].some(el=>el.textContent==='Consultando dados cadastrais'));
  await shot('03-consultando');
  await p.waitForSelector('[aria-label="Tentar novamente"]');
  await shot('04-erro');
  await p.click('[aria-label="Tentar novamente"]');
  const info = '[aria-label="Consultar informações cadastrais"]';
  await p.waitForSelector(info);
  await p.click(copy);
  assert.equal(await p.evaluate(() => navigator.clipboard.readText()), '12.ABC.345/01DE-35');
  assert.equal(calls, 2);
  await p.focus(text);
  await press('a');
  await p.keyboard.type('Atendimento fiscal');
  await press('a');
  await press('b');
  assert.equal((await form()).tratativa, '**Atendimento fiscal**');
  await press('i');
  assert.equal((await form()).tratativa, '***Atendimento fiscal***');
  await press('z');
  await press('y');
  await action('Itálico');
  assert.equal((await form()).tratativa, '**Atendimento fiscal**');
  await press('3', true);
  assert.equal((await form()).tratativa, '### **Atendimento fiscal**');
  await press('8', true);
  assert.equal((await form()).tratativa, '- **Atendimento fiscal**');
  await press('7', true);
  assert.equal((await form()).tratativa, '1. **Atendimento fiscal**');
  await p.keyboard.press('End');
  await p.keyboard.press('Enter');
  assert.equal((await form()).tratativa, '1. **Atendimento fiscal**\n2. ');
  await p.keyboard.press('Enter');
  assert.equal((await form()).tratativa, '1. **Atendimento fiscal**\n');
  for (let i = 0; i < 5; i++) await press('z');
  assert.equal((await form()).tratativa, '**Atendimento fiscal**');
  await p.focus(notes);
  await p.keyboard.type('Cadastro');
  await press('a');
  await action('Itálico', 'anotações');
  assert.equal((await form()).notes, '*Cadastro*');
  await press('k');
  await p.waitForSelector('dialog[aria-label="Inserir hiperlink"]');

  await p.$$eval('dialog input', (fields) => fields[1].focus());
  await p.keyboard.type('https://example.invalid/(teste)');
  await p.keyboard.press('Enter');
  await p.waitForSelector('dialog', { hidden: true });
  assert.equal((await form()).notes, '*[Cadastro](https://example.invalid/(teste))*');
  await press('z');
  await press('b');
  await set(1920, 1080);
  await shot('05-estilos');
  const { iconRegistry } = await import(
    '../../frontend/src/features/attendances/editor/images/iconRegistry.js'
  );
  assert.equal((await p.$$('[aria-label^="Inserir ícone"]')).length,0)

  const openEmoji=async()=>{
    await p.click('button[aria-label="Hub — Tratativa Final"]');
    await p.click('.dh-menu:popover-open button:nth-child(3)');
  }
  await p.focus(text)
  await p.keyboard.press('End')
  await p.focus(notes)
  const initialNotes=(await form()).notes
  for (const [source, item] of iconRegistry) {
    await openEmoji();
    const def=require('../src/emojis/generated').defaults.find(d=>d.value==='!['+item.label+']('+source+')')
    assert.ok(def)
    await p.waitForSelector('.dh-menu:popover-open button b')
    const current=await p.waitForFunction(name=>[...document.querySelectorAll('.dh-menu:popover-open button b')].find(b=>b.textContent===name)?.closest('button'),{},def.name)
    await current.click()
    await p.waitForSelector('.dh-menu:popover-open',{hidden:true})
    await wait(180)
    assert.equal((await form()).tratativa, '**Atendimento fiscal**![' + item.label + '](' + source + ')');
    assert.equal((await form()).notes,initialNotes)
    await press('z');
  }
  await openEmoji();
  await p.waitForSelector('.dh-menu:popover-open button b');
  assert.equal((await p.$$('.dh-menu:popover-open button b')).length, 20);
  await shot('06-icones');
  await p.type('.dh-menu:popover-open input', 'calendário');
  await p.keyboard.press('Enter');
  assert.match((await form()).tratativa, /!\[calendario\]/);
  const saved = await form();
  await set(1366, 768, true);
  await shot('07-escuro');
  const layout = () => p.$eval('dialog[aria-labelledby="company-title"]', (dialog) =>
    [dialog, dialog.querySelector('nav'), dialog.querySelector('footer')].map(el => {
      const { x, y, width, height } = el.getBoundingClientRect();
      return { x, y, width, height };
    }),
  );
  await p.click(info);
  await p.waitForSelector('dialog[open]');
  const desktop = await layout();
  await p.click('dialog [aria-label="Copiar CNPJ"]');
  assert.equal(await p.evaluate(() => navigator.clipboard.readText()), '12.ABC.345/01DE-35');
  const tabs = await p.$$('dialog nav button');
  assert.equal(tabs.length, 6);
  for (const [i, b] of tabs.entries()) {
    await b.click();
    await wait(80);
    await shot('08-aba-' + i);
    assert.deepEqual(await layout(), desktop, 'Posição e tamanho na aba ' + i);
    if (i === 1) assert.match(await p.$eval('dialog section', (e) => e.innerText), /Não informado/);
  }
  await p.keyboard.press('Escape');
  await p.waitForSelector('dialog', { hidden: true });
  await p.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'reduce' }]);
  for (const width of [768, 390]) {
    await set(width, 900);
    await shot('09-cadastro-' + width);
    assert.ok(await p.$eval(info, (b) => b.getBoundingClientRect().right <= innerWidth));
    await p.click(info);
    await p.waitForSelector('dialog[open]');
    await shot('10-detalhe-' + width);
    const mobile = await layout();
    assert.ok(mobile[0].width <= width && mobile[0].height <= 760);
    for (const button of await p.$$('dialog nav button')) {
      await button.click();
      await p.waitForFunction(() =>
        document.querySelector('dialog section').ariaLabel ===
        document.querySelector('dialog nav [aria-pressed="true"]').textContent,
      );
      assert.deepEqual(await layout(), mobile, 'Modal estável em ' + width + 'px');
    }
    await p.keyboard.press('Escape');
    await p.waitForSelector('dialog', { hidden: true });
  }
  await set(1366, 768);
  await p.click(info);
  await p.waitForSelector('dialog[open]');
  await shot('11-geral');
  const bright = await p.$$('dialog nav button');
  for (const [i, b] of bright.entries()) {
    await b.click();
    await wait(60);
    await shot('11-claro-' + i);
  }
  await p.keyboard.press('Escape');
  await p.waitForSelector('dialog', { hidden: true });
  assert.equal(calls, 2);
  assert.ok(!JSON.stringify(saved).includes('qsa'));
  await click('Finalizar');
  await p.waitForSelector(text, { hidden: true });
  const row = await db.attendance.findFirstOrThrow({ where: { userId: id } });
  assert.equal(row.status, 'finalized');
  assert.equal(row.tratativa, saved.tratativa);
  assert.equal(row.notes, saved.notes);
  assert.equal(row.cnpjSnapshotId, saved.cnpjSnapshotId);
  await p.waitForSelector('[aria-label="Excluir atendimento de ID interno ' + row.number + '"]');
  await p.$eval('[aria-label="Excluir atendimento de ID interno ' + row.number + '"]', (b) =>
    b.parentElement.parentElement.click(),
  );
  await p.waitForSelector(info);
  await p.click(copy);
  assert.equal(await p.evaluate(() => navigator.clipboard.readText()), '12.ABC.345/01DE-35');
  await p.click(info);
  await p.waitForSelector('dialog[open]');
  await p.keyboard.press('Escape');
  await p.waitForSelector('dialog', { hidden: true });
  await shot('12-finalizado');
  await click('Copiar e fechar');
  await p.waitForSelector(text, { hidden: true });
  assert.equal(calls, 2);
  await click('Novo');
  await p.waitForSelector(field);
  await p.focus(field);
  await p.keyboard.type('04252011000110');
  await p.waitForFunction(()=>[...document.querySelectorAll('.dh-loading[role=status]')].some(el=>el.textContent==='Consultando dados cadastrais'));
  await p.keyboard.press('Backspace');
  await wait(1650);
  assert.equal(await p.$(info), null);
  await p.keyboard.type('0');
  await p.waitForFunction(()=>[...document.querySelectorAll('.dh-loading[role=status]')].some(el=>el.textContent==='Consultando dados cadastrais'));
  await p.focus(text);
  await press('a');
  await p.keyboard.type('Pendente');
  await click('Finalizar');
  await p.waitForSelector(text, { hidden: true });
  await wait(1550);
  const pending = await db.attendance.findFirstOrThrow({ where: { userId: id, tratativa: 'Pendente' } });
  assert.equal(pending.cnpjSnapshotId, null);
  await p.$eval('[aria-label="Excluir atendimento de ID interno ' + pending.number + '"]', (b) =>
    b.parentElement.parentElement.click(),
  );
  await p.waitForSelector('[aria-label="Consultar cadastro"]');
  assert.equal(calls, 4);
  await p.click('[aria-label="Consultar cadastro"]');
  await p.waitForSelector(info);
  await p.click(info);
  await p.waitForSelector('dialog[open]');
  assert.match(await p.$eval('dialog', (d) => d.innerText), /Consulta complementar posterior/);
  await shot('13-complemento');
  const after = await db.attendance.findUnique({ where: { id: pending.id } });
  assert.equal(after.companyName, pending.companyName);
  assert.equal(after.tratativa, pending.tratativa);
  assert.equal(+after.closedAt, +pending.closedAt);
  assert.deepEqual(errors, []);
  assert.deepEqual(external, []);
});

async function verifyDailyCards(page, userId, click) {
  const input = '[aria-label="Data dos atendimentos"]';
  const today = await page.$eval(input, el => el.value);
  const setDay = day => page.$eval(input, (el, value) => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(el, value);
    el.dispatchEvent(new Event('change', { bubbles: true }));
  }, day);
  const rows = [];
  for (const [type, time] of [['phone', '02:57'], ['ticket', '02:58'], ['phone', '02:59'], ['phone', '03:00']]) {
    rows.push(await db.attendance.create({
      data: { userId, type, descricao: 'numeracaoteste', openedAt: new Date(`2025-01-01T${time}Z`) },
    }));
  }
  const expectCards = async (selector, expected) => {
    await page.waitForFunction((css, labels) => {
      const cards = [...document.querySelectorAll(css)];
      return cards.length === labels.length && cards.every((card, i) =>
        card.textContent.trim() === labels[i].title &&
        card.closest('article, [class~="group"]').querySelector(`[aria-label="Excluir atendimento de ID interno ${labels[i].number}"]`));
    }, {}, selector, expected.map(([index, n]) => ({title: `Nº ${n}`, number: rows[index].number})));
  };
  await setDay('2024-12-31');
  await expectCards('.dh h4', [[2, 2], [0, 1]]);
  const measure = () => page.$eval('.dh', history => {
    const bounds = el => {
      const { x, width } = el.getBoundingClientRect();
      return [x, width];
    };
    return { page: bounds(history.parentElement), card: bounds(history.querySelector('h4').closest('.group')) };
  });
  const phoneLayout = await measure();
  await click('Tickets');
  await expectCards('.dh h4', [[1, 1]]);
  assert.deepEqual(await measure(), phoneLayout);
  await click('Ligações');
  await expectCards('.dh h4', [[2, 2], [0, 1]]);
  await page.click('[aria-label="Pesquisar atendimentos"]');
  await page.type('[aria-label="Pesquisa histórica"]', 'numeracaoteste');
  await expectCards('.dh-results h3', [[3, 1], [2, 2], [1, 1], [0, 1]]);
  const dates = await page.$$eval('.dh-results article', cards => cards.map(c => c.innerText));
  assert.match(dates[0], /01\/01\/2025/);
  assert.match(dates[1], /31\/12\/2024/);
  await click('Encerrar pesquisa');
  await setDay(today);
  await page.waitForSelector('.dh h4', { hidden: true });
  assert.deepEqual(await page.$eval('.dh', history => {
    const { x, width } = history.parentElement.getBoundingClientRect();
    return [x, width];
  }), phoneLayout.page);
  await db.attendance.deleteMany({ where: { userId, id: { in: rows.map(r => r.id) } } });
}
