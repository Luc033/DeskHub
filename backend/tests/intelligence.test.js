const test = require('node:test');
const assert = require('node:assert/strict');
const { randomUUID } = require('node:crypto');
const express = require('express');
const path = require('node:path');
const jwt = require('jsonwebtoken');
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
  await require('events').once(server, 'listening');
  const url = 'http://127.0.0.1:' + server.address().port;
  await db.user.create({
    data: { id, name: 'Homologação', email: id + '@example.invalid', password: '!' },
  });
  const browser = await require('puppeteer').launch({
    executablePath: '/usr/bin/chromium',
    args: process.env.CHROME_TEST_ARGS?.split(' ') ?? [],
  });
  t.after(async () => {
    await browser.close();
    server.close();
    await db.attendance.deleteMany({ where: { userId: id } });
    await db.user.delete({ where: { id } });
    await db.$disconnect();
  });
  await browser.defaultBrowserContext().overridePermissions(url, ['clipboard-read', 'clipboard-write']);
  const p = await browser.newPage();
  p.setDefaultTimeout(6500);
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
  const form = () =>
    p.evaluate((id) => JSON.parse(localStorage.getItem('deskhub:attendance-draft:v2:' + id)).form, id);
  const field = 'input[aria-label=CNPJ]',
    copy = '[aria-label="Copiar CNPJ formatado"]';
  const text = '#tratativa-textarea',
    notes = '#anotacoes-textarea';
  const action = (name, label = 'tratativa') => p.click('[aria-label="' + name + ' — ' + label + '"]');
  const token = jwt.sign({ id, role: 'user' }, process.env.JWT_SECRET);
  await p.evaluateOnNewDocument((token) => localStorage.setItem('deskhub_token', token), token);
  await p.goto(url);
  await set(1366, 768);
  await click('Atendimentos');
  await p.waitForSelector('.dh-collapsed');
  await click('Novo');
  await p.waitForSelector(text);
  await shot('01-vazio');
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
  await p.waitForSelector('.lucide-loader-circle');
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
  await p.waitForSelector('dialog[aria-label="Editar link"]');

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
  const openEmoji=()=>p.click('button[title="Inserir na Tratativa Final"]')
  await p.focus(text)
  await press('a')
  await p.focus(notes)
  const initialNotes=(await form()).notes
  for (const [source, item] of iconRegistry) {
    await openEmoji();
    await p.waitForSelector('dialog [data-item]');
    await p.$$eval(
      'dialog [data-item]',
      (items, i) => items[i].click(),
      [...iconRegistry.keys()].indexOf(source),
    );
    assert.equal((await form()).tratativa, '**Atendimento fiscal**![' + item.label + '](' + source + ')');
    assert.equal((await form()).notes,initialNotes)
    await press('z');
  }
  await openEmoji();
  await p.waitForSelector('dialog [data-item]');
  assert.equal((await p.$$('dialog [data-item]')).length, 20);
  await shot('06-icones');
  await p.type('dialog input', 'calendário');
  await p.keyboard.press('Enter');
  assert.match((await form()).tratativa, /!\[calendario\]/);
  const saved = await form();
  await set(1366, 768, true);
  await shot('07-escuro');
  await p.click(info);
  await p.waitForSelector('dialog[open]');
  await p.click('dialog [aria-label="Copiar CNPJ"]');
  assert.equal(await p.evaluate(() => navigator.clipboard.readText()), '12.ABC.345/01DE-35');
  const tabs = await p.$$('dialog nav button');
  assert.equal(tabs.length, 6);
  for (const [i, b] of tabs.entries()) {
    await b.click();
    await wait(80);
    await shot('08-aba-' + i);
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
  await p.waitForSelector('[aria-label="Excluir atendimento ' + row.number + '"]');
  await p.$eval('[aria-label="Excluir atendimento ' + row.number + '"]', (b) =>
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
  await p.waitForSelector('.lucide-loader-circle');
  await p.keyboard.press('Backspace');
  await wait(1650);
  assert.equal(await p.$(info), null);
  await p.keyboard.type('0');
  await p.waitForSelector('.lucide-loader-circle');
  await p.focus(text);
  await press('a');
  await p.keyboard.type('Pendente');
  await click('Finalizar');
  await p.waitForSelector(text, { hidden: true });
  await wait(1550);
  const pending = await db.attendance.findFirstOrThrow({ where: { userId: id, tratativa: 'Pendente' } });
  assert.equal(pending.cnpjSnapshotId, null);
  await p.$eval('[aria-label="Excluir atendimento ' + pending.number + '"]', (b) =>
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
