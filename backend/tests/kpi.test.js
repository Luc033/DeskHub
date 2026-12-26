const test = require('node:test');
const assert = require('node:assert/strict');
const express = require('express');
const { randomUUID } = require('node:crypto');
const path = require('node:path');

// Exige banco local exclusivo, já inicializado, e build do frontend.
const db = new URL(process.env.DATABASE_URL);
assert.equal(db.hostname, '127.0.0.1');
assert.equal(db.pathname, '/deskhub_test');
process.env.JWT_SECRET = randomUUID();
process.env.REFRESH_SECRET = randomUUID();
const prisma = require('../src/lib/prisma');
const routes = require('../src/routers/routes');

test('histórico autenticado, isolamento, escrita diária e UI', async (t) => {
  const app = express();
  app.use(express.json(), express.static(path.resolve(__dirname, '../../frontend/dist')));
  let fail = false;
  app.use('/api/kpis', (req, res, next) => (fail ? res.sendStatus(503) : next()));
  let failSave = false;
  app.put('/api/settings/kpi', (req, res, next) => (failSave ? res.sendStatus(503) : next()));
  let pendingMigration = false;
  app.use('/api/settings/kpi', (req, res, next) =>
    pendingMigration ? res.status(503).json({ code: 'KPI_SCHEMA_OUTDATED' }) : next(),
  );
  let interrupted = false;
  app.use('/api/attendances', (req, res, next) => {
    if (interrupted && req.method !== 'GET') return res.sendStatus(401);
    next();
  });
  let requests = 0;
  app.post('/api/attendances/search', (req, res, next) => {
    requests++;
    if (req.body.query === 'atrasada') return setTimeout(() => res.json({ items: [], total: 0 }), 850);
    next();
  });
  app.post('/api/cnpj/lookup', require('../src/middlewares/auth'), async (req, res) => {
    const cnpj = req.body.cnpj;
    const companyName = 'Empresa simulada';
    const snapshot = await prisma.cnpjSnapshot.create({
      data: { cnpj, userId: req.userId, payload: { cnpj, razao_social: companyName } },
    });
    res.json({ cnpj, companyName, snapshotId: snapshot.id });
  });
  app.use('/api', routes);
  const server = app.listen(0, '127.0.0.1');
  await require('node:events').once(server, 'listening');
  const url = 'http://127.0.0.1:' + server.address().port;
  const users = [randomUUID(), randomUUID()];
  const [a, b] = users;
  const orphan = randomUUID();
  t.after(async () => {
    server.close();
    const where = { OR: [{ userId: { in: users } }, { id: orphan }] };
    await prisma.dailyKpi.deleteMany({ where });
    await prisma.attendance.deleteMany({ where });
    await prisma.user.deleteMany({ where: { id: { in: users } } });
    await prisma.$disconnect();
  });
  const password = randomUUID();
  const hash = await require('bcryptjs').hash(password, 4);
  await prisma.user.createMany({
    data: users.map((id) => ({ id, name: 'Teste', email: id + '@example.invalid', password: hash })),
  });
  await prisma.user.update({where:{id:a},data:{
    defaultTratativaPhone:'Modelo de ligação',defaultTratativaTicket:'Modelo de ticket'
  }});
  const tokens = await require("./sessions")(users);
  const owners = [a, b, null];
  await prisma.attendance.createMany({
    data: owners.map((userId) => ({
      id: userId ? randomUUID() : orphan,
      userId,
      type: 'phone',
      openedAt: new Date('2026-01-01T02:59Z'),
    })),
  });
  await prisma.attendance.create({
    data: { userId: a, type: 'ticket', openedAt: new Date('2018-03-01T12:00Z') },
  });
  await prisma.dailyKpi.createMany({
    data: owners.map((userId) => ({
      id: userId ? randomUUID() : orphan,
      userId,
      date: new Date('2025-12-31'),
      missedCalls: 3,
      pausesMins: 61,
    })),
  });
  const token = (id) => tokens.get(id);
  const api = (id, route, body) =>
    fetch(url + '/api/' + route, {
      method: body ? (route === 'settings/kpi' ? 'PUT' : 'POST') : 'GET',
      body: JSON.stringify(body),
      headers: { ...require('./browserSession').headers(token(id)), 'Content-Type': 'application/json' },
    });
  for (const route of ['attendances', 'kpis']) {
    assert.equal((await fetch(url + '/api/' + route)).status, 401);
    for (const id of users) {
      const rows = await (await api(id, route + '?userId=' + b)).json();
      assert.equal(rows.length, id === a && route === 'attendances' ? 2 : 1);
      assert.ok(rows.every((row) => row.userId === id));
    }
  }
  const settings = 'settings/kpi';
  const { defaults } = await (await api(a, settings)).json();
  assert.deepEqual(defaults, {
    dailyCallTarget: 25,
    dailyTicketTarget: 3,
    dailyPauseLimitMins: 150,
    attendanceRateTarget: 94,
  });
  for (const bad of [
    { dailyCallTarget: 0.2 },
    { dailyTicketTarget: -1 },
    { dailyPauseLimitMins: 1441 },
    { attendanceRateTarget: 101 },
    { attendanceRateTarget: '4' },
    { attendanceRateTarget: 0.001 },
    { dailyCallTarget: null },
  ]) {
    assert.equal((await api(a, settings, { ...defaults, ...bad })).status, 400);
  }
  assert.equal((await api(a, settings, {})).status, 400);
  assert.equal((await api(b, settings, { ...defaults, dailyCallTarget: 0, userId: a })).status, 200);
  assert.equal((await (await api(a, settings)).json()).dailyCallTarget, 25);
  assert.equal((await api(undefined, 'kpis')).status, 401);
  for (const [model, route, data] of [
    ['message', 'messages', { topic: 'Teste', title: 'Título', content: 'Texto' }],
    ['shortcut', 'shortcuts', { title: 'Título', content: 'Conteúdo' }],
    ['link', 'links', { title: 'Título', url: 'https://example.invalid' }],
    ['emoji', 'emojis', { name: 'Teste', value: '🙂' }],
    ['category', 'categories', { name: 'Teste' }],
  ]) {
    const row = await prisma[model].create({ data: { ...data, userId: a } });
    try {
      const update = (id) =>
        fetch(url + '/api/' + route + '/' + row.id, {
          method: 'PUT',
          headers: { ...require('./browserSession').headers(token(id)), 'Content-Type': 'application/json' },
          body: JSON.stringify(data),
        });
      assert.equal((await update(b)).status, 404);
      assert.equal((await update(a)).status, 200);
    } finally {
      await prisma[model].delete({ where: { id: row.id } });
    }
  }
  const before = await prisma.dailyKpi.findMany({ where: { userId: a } });
  assert.equal((await api(a, 'kpis', { missedCalls: -1 })).status, 400);
  assert.equal((await api(a, 'kpis', { date: '1999-01-01', missedCalls: 1 })).status, 409);
  const responses = await Promise.all(
    Array.from({ length: 12 }, (_, i) =>
      api(a, 'kpis', i % 2 ? { missedCalls: 6, userId: b } : { pausesMins: 70 }),
    ),
  );
  assert.ok(responses.every((r) => r.ok));
  assert.equal(await prisma.dailyKpi.count({ where: { userId: a } }), 2);
  assert.equal(await prisma.dailyKpi.count({ where: { userId: b } }), 1);
  assert.deepEqual(await prisma.dailyKpi.findMany({ where: { id: before[0].id } }), before);
  assert.ok(await prisma.dailyKpi.findUnique({ where: { id: orphan } }));

  const browser = await require('puppeteer').launch({
    executablePath: process.env.CHROME_BIN || '/usr/bin/chromium',
    args: process.env.CHROME_TEST_ARGS?.split(' ') ?? [],
  });
  t.after(() => browser.close());
  await browser.defaultBrowserContext().overridePermissions(url, ['clipboard-read', 'clipboard-write']);
  const page = await browser.newPage();
  await page.setViewport({ width: 1440, height: 950 });
  page.setDefaultTimeout(Number(process.env.DESKHUB_UI_TIMEOUT || 5000));
  page.on('pageerror', (err) => console.error(err.message));
  await page.emulateTimezone('Asia/Tokyo');
  await require('./browserSession').signIn(page,url,token(a));
  await page.evaluateOnNewDocument(() => {
    localStorage.setItem('my_default_tratativa_phone', 'Legado sem proprietário');
    localStorage.setItem('my_default_tratativa_ticket', 'Legado sem proprietário');
    localStorage.setItem('my_missed_calls', '99');
    localStorage.setItem('my_pauses', '19:00');
  }, token(a));
  await page.setRequestInterception(true);
  page.on('request', (request) => {
    const hub = {
      messages: { content: 'mensagem' },
      shortcuts: { content: 'rota' },
      links: { url: 'https://example.invalid' },

    };
    if(request.url().endsWith('/api/emojis/catalog'))return request.respond({contentType:'application/json',body:JSON.stringify({items:[{id:'1',name:'Atalho',command:'xyz',value:'🙂'}],visuals:[],version:'fixture'})})
    const item = hub[request.url().split('/').pop()];
    if (item && request.method() === 'GET')
      return request.respond({
        contentType: 'application/json',
        body: JSON.stringify([{ id: '1', name: 'Atalho', title: 'Atalho', command: 'xyz', ...item }]),
      });
    if (request.url().startsWith('https://brasilapi.com.br/')) return request.abort();
    return request.continue();
  });
  await page.goto(url);
  const click = async (label) => {
    await page.waitForFunction(
      (text) => Array.from(document.querySelectorAll('button')).some((b) => b.innerText.trim() === text),
      {},
      label,
    );
    await page.evaluate(
      (text) =>
        Array.from(document.querySelectorAll('button'))
          .find((b) => b.innerText.trim() === text)
          .click(),
      label,
    );
  };
  const wait = (label) =>
    page.waitForFunction(
      (text) => document.body.innerText.toLowerCase().includes(text.toLowerCase()),
      {},
      label,
    );
  const select = (i, n) =>
    page.evaluate(
      (i, n) => {
        const field = document.querySelectorAll('select')[i];
        field.value = String(n);
        field.dispatchEvent(new Event('change', { bubbles: true }));
      },
      i,
      n,
    );
  try {
    async function openSettings() {
      await page.waitForSelector('button .lucide-chevron-down');
      await page.evaluate(() =>
        Array.from(document.querySelectorAll('button'))
          .find((b) => b.textContent.includes('Operador'))
          .click(),
      );
      await click('Configuracoes');
      await wait('V' + require('../../frontend/package.json').version);
      await page.waitForFunction(
        () =>
          Array.from(document.querySelectorAll('button')).filter((b) => b.innerText.trim() === 'KPI')
            .length === 2,
      );
      await page.evaluate(() =>
        Array.from(document.querySelectorAll('button'))
          .filter((b) => b.innerText.trim() === 'KPI')
          .at(-1)
          .click(),
      );
      if (pendingMigration) {
        await wait('O banco de dados das metas precisa de atualização');
        assert.equal(await page.$('input[name=calls]'), null);
        pendingMigration = false;
        await click('Tentar novamente');
      }
      await page.waitForSelector('input[name=calls]');
    }
    pendingMigration = true;
    await openSettings();
    assert.equal(await page.$eval('input[name=calls]', (el) => el.value), '25');
    assert.equal(
      await page.$eval(
        'input[name=calls]',
        (el) => el.form.querySelector('button:not([type=button])').disabled,
      ),
      true,
    );
    if (process.env.UI_SHOTS)
      await page.screenshot({ path: path.join(process.env.UI_SHOTS, 'goals.png') });
    async function setGoal(name, value) {
      await page.$eval(
        'input[name=' + name + ']',
        (el, v) => {
          Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(el, v);
          el.dispatchEvent(new Event('input', { bubbles: true }));
        },
        value,
      );
    }
    await setGoal('hours', '24');
    assert.deepEqual(await page.$eval('input[name=minutes]', (el) => [el.disabled, el.value]), [
      true,
      '0',
    ]);
    await setGoal('rate', '94,321');
    assert.equal(await page.$eval('input[name=rate]', (el) => el.getAttribute('aria-invalid')), 'true');
    assert.equal(
      await page.$eval(
        'input[name=calls]',
        (el) => el.form.querySelector('button:not([type=button])').disabled,
      ),
      true,
    );
    await click('Restaurar padrões');
    await wait('Restaurar metas padrão?');
    await click('Cancelar');
    await page.waitForSelector('dialog[open]', { hidden: true });
    await page.evaluate(() => {
      const form = document.querySelector('input[name=calls]').form;
      Object.entries({ calls: 55, rate: 65.75, hours: 1, minutes: 7, tickets: 9 }).forEach(
        ([name, n]) => {
          const el = form.elements[name];
          Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(
            el,
            String(n).replace('.', ','),
          );
          el.dispatchEvent(new Event('input', { bubbles: true }));
        },
      );
    });
    await wait('Alterações não salvas');
    await click('Minha Conta');
    await wait('Descartar alterações?');
    await click('Cancelar');
    await page.waitForSelector('dialog[open]', { hidden: true });
    failSave = true;
    await click('Salvar configurações');
    await wait('Não foi possível salvar');
    assert.equal(await page.$eval('input[name=rate]', (el) => el.value), '65,75');
    failSave = false;
    await click('Salvar configurações');
    await wait('Configurações salvas');
    await page.reload();
    await openSettings();
    assert.equal(await page.$eval('input[name=calls]', (el) => el.value), '55');
    assert.equal((await (await api(b, settings)).json()).dailyCallTarget, 0);
    assert.equal((await (await api(a, settings)).json()).dailyPauseLimitMins, 67);
    fail = true;
    await click('KPI');
    await wait('Falha ao carregar');
    fail = false;
    await click('Tentar novamente');
    await wait('DeskHub KPIs');
    await wait('65.75% de atendimento');
    await select(0, 2025);
    await select(1, 11);
    await wait('25%');
    await wait('1h 1m');
    assert.doesNotMatch(await page.evaluate(() => document.body.innerText), /radar operacional/i);
    await click('Visão Semanal');
    for (let i = 1; i <= 5; i++) {
      await select(2, i);
      await wait(i === 5 ? '1h 1m' : 'Sem registros');
    }
    await select(1, 2);
    await select(2, 6);
    assert.equal(await page.evaluate(() => document.querySelectorAll('select')[2].value), '6');
    await select(0, 2018);
    await select(2, 1);
    await wait('01/03');
    const historical = await prisma.attendance.create({
      data: {
        userId: a,
        type: 'phone',
        status: 'finalized',
        category: 'Fiscal',
        openedAt: new Date('2025-12-03T17:27Z'),
        descricao: 'Consulta de emissão de NF-e',
        tratativa: 'Para corrigir a rejeição 225, verifique o XML.',
      },
    });
    await prisma.attendance.create({
      data: { userId: b, type: 'phone', tratativa: 'Rejeição 225 alheia' },
    });
    await prisma.attendance.createMany({
      data: [
        [
          '2025-11-21',
          'Análise da rejeição na emissão de NF-e',
          'A rejeição 225 ocorre quando há inconsistências na identificação do destinatário.',
        ],
        [
          '2025-11-12',
          'Validação do cadastro do destinatário',
          'Revise a rejeição 225 antes de transmitir a nota fiscal.',
        ],
        [
          '2025-11-05',
          'Rejeição 225 em devolução',
          'A rejeição 225 pode ocorrer em uma devolução de mercadoria.',
        ],
        [
          '2025-10-30',
          'Ajuste no XML',
          'Para tratar a rejeição 225, confira o cadastro do cliente e o endereço.',
        ],
        ['2025-10-17', 'NF-e de saída', 'Foi possível corrigir a rejeição 225 após atualizar o CNPJ.'],
      ].map(([day, descricao, tratativa]) => ({
        userId: a,
        type: 'phone',
        status: 'finalized',
        category: 'Fiscal',
        openedAt: new Date(day + 'T13:30Z'),
        descricao,
        tratativa,
      })),
    });
    const disposable = await prisma.attendance.create({
      data: { userId: a, type: 'phone', descricao: 'Teste de exclusão' },
    });
    const otherUser = await prisma.attendance.create({ data: { userId: b, type: 'phone' } });
    const removeBatch = (ids) =>
      fetch(url + '/api/attendances/batch', {
        method: 'DELETE',
        headers: { ...require('./browserSession').headers(token(a)), 'Content-Type': 'application/json' },
        body: JSON.stringify({ ids, revisions: ids.map(()=>'0') }),
      });
    assert.equal((await removeBatch([disposable.id, otherUser.id])).status, 409);
    assert.equal(
      await prisma.attendance.count({ where: { id: { in: [disposable.id, otherUser.id] } } }),
      2,
    );
    const temp = await prisma.attendance.create({
      data: { userId: a, type: 'phone', openedAt: disposable.openedAt },
    });
    assert.equal((await removeBatch([temp.id])).status, 409);
    assert.equal((await prisma.attendance.findUniqueOrThrow({ where: { id: temp.id } })).userId, a);
    await openSettings();
    await click('Restaurar padrões');
    await page.click('dialog .dh-primary');
    await wait('Configurações salvas com sucesso');
    assert.equal((await (await api(a, settings)).json()).dailyCallTarget, defaults.dailyCallTarget);
    assert.equal(
      (
        await api(a, settings, {
          ...defaults,
          dailyCallTarget: 55,
          dailyTicketTarget: 9,
          attendanceRateTarget: 65.75,
          dailyPauseLimitMins: 67,
        })
      ).status,
      200,
    );
    await click('Atendimentos');
    await page.waitForSelector('.dh-collapsed');
    await page.waitForSelector('[aria-label="Excluir atendimento de ID interno '+disposable.number+'"]');
    await page.setViewport({ width: 1920, height: 1080 });
    await capture('collapsed');
    await page.click('.dh-collapsed button');
    await capture('expanded');
    const search = '[aria-label="Pesquisa histórica"]';
    await page.waitForSelector(search);
    await page.type(search, 'atrasada');
    await page.keyboard.press('Enter');
    await page.waitForResponse((r) => r.url().endsWith('/attendances/search'));
    assert.equal(requests, 1);
    await page.click('[aria-label="Limpar busca"]');
    await page.type(search, 'invalido:abc');
    await page.keyboard.press('Enter');
    await wait('Operador desconhecido');
    await capture('error');
    await page.click('[aria-label="Limpar busca"]');
    await page.type(search, 'atrasada');
    await page.keyboard.press('Enter');
    await new Promise((resolve) => setTimeout(resolve, 120));
    await page.click('[aria-label="Limpar busca"]');
    await page.type(search, 'rejeicao 225');
    await capture('loading');
    await wait('6 atendimentos encontrados');
    await new Promise((resolve) => setTimeout(resolve, 650));
    assert.equal(requests, 4);
    assert.equal(
      await page.$eval('.dh-results mark', (el) => el.innerText.toLowerCase()),
      'rejeição 225',
    );
    assert.equal(await page.$eval('.dh-results h3', (el) => el.textContent.includes('Nº ')), true);
    assert.ok(await page.$(`.dh-results [aria-label="Excluir atendimento de ID interno ${historical.number}"]`));
    assert.ok(await page.$$eval('.dh-results h3', headings =>
      headings.every(h => /^Nº \d+$/.test(h.textContent.trim()))));
    assert.equal(await page.evaluate(() => document.body.innerText.includes('Excluir todos')), false);
    const filters = 'button[aria-label="Filtros avançados"]';
    await page.click(filters);
    await page.waitForSelector('dialog[open] summary');
    await page.click('dialog summary');
    await page.evaluate(() =>
      Array.from(document.querySelectorAll('dialog details label'))
        .find((l) => l.textContent === 'Fiscal')
        .click(),
    );
    await page.click('dialog summary');
    await page.click('dialog button[aria-pressed=false]');
    await page.type('dialog input[aria-label="Palavras obrigatórias"]', '225');
    await page.keyboard.press('Enter');
    async function capture(name) {
      if (!process.env.UI_SHOTS) return;
      await page.evaluate(() =>
        Promise.all(
          document
            .getAnimations()
            .filter((a) => a.effect.getTiming().iterations !== Infinity)
            .map((a) => a.finished.catch(() => {})),
        ),
      );
      await page.screenshot({ path: path.join(process.env.UI_SHOTS, name + '.png') });
    }
    await page.setViewport({ width: 1366, height: 768 });
    await capture('filters-laptop');
    await page.setViewport({ width: 1440, height: 950 });
    await capture('filters');
    await page.setViewport({ width: 390, height: 844 });
    await page.evaluate(() => document.documentElement.classList.add('dark'));
    await capture('filters-small');
    assert.ok(await page.$eval('dialog', (el) => el.scrollWidth <= el.clientWidth + 1));
    await page.evaluate(() => document.documentElement.classList.remove('dark'));
    await page.setViewport({ width: 1440, height: 950 });
    await click('Aplicar filtros');
    await wait('6 atendimentos encontrados');
    await wait('Categoria: Fiscal');
    await capture('results');
    await page.click(filters);
    await page.waitForSelector('dialog[open]');
    await page.select('dialog select[aria-label="Status"]', 'in_progress');
    await page.click('dialog button[type=submit]');
    await wait('Nenhum atendimento encontrado');
    await page.click(filters);
    await page.waitForSelector('dialog[open]');
    await page.select('dialog select[aria-label="Status"]', 'finalized');
    await click('Cancelar');
    await page.waitForSelector('dialog[open]', { hidden: true });
    await wait('Nenhum atendimento encontrado');
    await page.click(filters);
    await page.select('dialog select[aria-label="Status"]', 'finalized');
    await click('Aplicar filtros');
    await wait('6 atendimentos encontrados');
    await click('Abrir atendimento');
    await page.waitForSelector('#attendance-form');
    async function checkFinalizedLayout() {
      await page.waitForSelector('#attendance-form:not([inert])');
      const state = await page.$eval('#attendance-form', (form) => {
        const panels = [...form.querySelectorAll('.cm-content')];
        const [left, right] = panels.map((el) => el.closest('.cm-editor').getBoundingClientRect());
        return {
          fields: [...form.querySelectorAll('input')].map((el) => el.readOnly),
          editors: panels.map(
            (el) => !el.isContentEditable && el.getAttribute('aria-readonly') === 'true',
          ),
          aligned: left.top === right.top && left.right < right.left && left.height > 0,
          disabled: [...form.querySelectorAll('button:disabled')]
            .map((b) => b.innerText.trim())
            .filter(Boolean),
        };
      });
      assert.deepEqual(state.fields, [true, true, true,true]);
      assert.deepEqual(state.editors, [true, true]);
      assert.ok(state.aligned);
      assert.deepEqual(state.disabled.filter(x=>x!=='CNPJ'), [

        'Limpar',
        'Limpar',
      ]);
    }
    await checkFinalizedLayout();
    const openedNumber = await page.$eval('[data-internal-id]', (button) =>
      Number(button.textContent.match(/ID interno: (\d+)/)[1]),
    );
    const openedRow = await prisma.attendance.findFirstOrThrow({
      where: { userId: a, number: openedNumber },
    });
    assert.equal(await page.$('[title="Copiar ID interno"]'), null);
    await click('Copiar e fechar');
    await page.waitForSelector('#attendance-form', { hidden: true });
    assert.equal(await page.evaluate(() => navigator.clipboard.readText()), openedRow.tratativa);
    await wait('6 atendimentos encontrados');
    await click('Limpar filtros');
    assert.equal(await page.$eval(search, (el) => el.value), 'rejeicao 225');
    await click('Encerrar pesquisa');
    const trash = '[aria-label="Excluir atendimento de ID interno ' + disposable.number + '"]';
    await page.waitForSelector(trash);
    // A stale presence marker must not block a saved row after tab closure.
    await page.evaluate(k=>localStorage.setItem(k,String(Date.now()+120000)), 'dh:editing:'+a+':'+disposable.id+':stale');
    await page.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'reduce' }]);
    await click('Selecionar atendimentos');
    await page.click('[aria-label="Selecionar atendimento de ID interno '+disposable.number+'"]');
    await click('Excluir selecionados (1)');
    await page.waitForSelector('dialog[open]');
    assert.ok(await page.$eval('dialog .dh-delete', (b) => b.disabled));
    await page.type('dialog input', 'EXCLUIR');
    assert.equal(await page.$eval('dialog .dh-delete', (b) => b.disabled), false);
    await page.keyboard.press('Escape');
    await page.waitForSelector('dialog[open]', { hidden: true });
    await click('Cancelar');
    await page.click(trash);
    await page.waitForSelector('dialog[open]');
    assert.equal(await page.evaluate(() => document.activeElement.innerText.trim()), 'Cancelar');
    await page.keyboard.press('Tab');
    await page.keyboard.down('Shift');
    await page.keyboard.press('Tab');
    await page.keyboard.up('Shift');
    assert.equal(await page.evaluate(() => document.activeElement.innerText.trim()), 'Cancelar');
    await page.click('dialog .dh-close');
    await page.waitForSelector('dialog[open]', { hidden: true });
    assert.equal(await page.evaluate((s) => document.activeElement.matches(s), trash), true);
    await page.emulateMediaFeatures([]);
    await page.$eval(trash, b => b.parentElement.parentElement.click());
    await page.waitForSelector('[data-workspace-phase="open"] .ws-minimize');
    await page.click('.ws-minimize');
    await page.waitForSelector('.ws-dock');
    await page.click(trash);
    await wait('Excluir atendimento?');
    await page.waitForSelector('dialog[open]');
    if (process.env.UI_SHOTS) {
      await page.evaluate(() => Promise.all(document.getAnimations().map((a) => a.finished)));
      await page.screenshot({ path: path.join(process.env.UI_SHOTS, 'delete.png') });
    }
    await click('Cancelar');
    await page.waitForSelector('dialog[open]', { hidden: true });
    await page.click(trash);
    await click('Excluir atendimento');
    await page.waitForSelector(trash, { hidden: true });
    await page.waitForSelector('.ws-dock',{hidden:true});
    assert.equal(await prisma.attendance.count({ where: { id: disposable.id } }), 0);
    await page.waitForFunction(() => document.querySelector('input[type=number]')?.value === '6');
    await new Promise((resolve) => setTimeout(resolve, 1200));
    const today = (await (await api(a, 'kpis')).json()).find((row) => row.id !== before[0].id);
    assert.equal(today.missedCalls, 6);
    assert.equal(today.pausesMins, 70);
    const draftKey = 'deskhub:attendance-draft:v3:' + a;
    const draft = () => page.evaluate((k) => JSON.parse(localStorage.getItem(Object.keys(localStorage).find(key=>key.startsWith(k+':')))), draftKey);
    const fill = (selector, value) =>
      page.evaluate(
        (selector, value) => {
          const el = document.querySelector(selector);
          Object.getOwnPropertyDescriptor(Object.getPrototypeOf(el), 'value').set.call(el, value);
          el.dispatchEvent(new Event('input', { bubbles: true }));
        },
        selector,
        value,
      );
    await click('Novo');
    await page.waitForSelector('#attendance-form');
    const cnpj = 'input[aria-label=CNPJ]';
    await page.focus(cnpj);
    await page.evaluate(() => {
      const source = document.createElement('input');
      source.id = 'clipboard-source';
      source.value = '12.abc.345/01de-35';
      document.querySelector('#attendance-form').append(source);
      source.select();
    });
    await ctrl('c');
    await page.$eval('#clipboard-source', (el) => el.remove());
    await page.focus(cnpj);
    await ctrl('v');
    await page.waitForFunction(
      () => document.querySelector('input[aria-label=CNPJ]').value === '12.ABC.345/01DE-35',
    );
    await ctrl('z');
    assert.equal(await page.$eval(cnpj, (el) => el.value), '');
    await page.keyboard.type('04252011000110');
    await wait('Empresa simulada');
    await page.keyboard.press('Backspace');
    await page.keyboard.type('1');
    assert.equal((await draft()).form.companyName, '');
    await page.$eval(cnpj, (el) => el.setSelectionRange(4, 5));
    await page.keyboard.type('a');
    assert.equal((await draft()).form.cnpj, '04.2A2.011/0001-11');
    assert.equal(await page.$eval(cnpj, (el) => el.selectionStart), 5);
    await page.keyboard.down('Control');
    await page.keyboard.press('z');
    assert.equal((await draft()).form.cnpj, '04.252.011/0001-11');
    await page.keyboard.press('y');
    await page.keyboard.up('Control');
    assert.equal((await draft()).form.cnpj, '04.2A2.011/0001-11');
    interrupted = true;
    const editor = '#tratativa-textarea';
    const notes = '#anotacoes-textarea';
    async function ctrl(key) {
      await page.keyboard.down('Control');
      await page.keyboard.press(key);
      await page.keyboard.up('Control');
    }
    await page.focus(editor);
    await ctrl('a');
    const markdown =
      require('node:fs').readFileSync(
        path.resolve(__dirname, '../../frontend/tests/editor-preview.txt'),
        'utf8',
      ) + '  Olá 🌎  \nfim';
    await page.keyboard.sendCharacter(markdown);
    await page.click('[aria-label="Limpar tratativa"]');
    assert.equal((await draft()).form.tratativa, 'Modelo de ligação');
    await ctrl('z');
    await page.focus(notes);
    await page.keyboard.type('interno');
    await ctrl('z');
    assert.equal((await draft()).form.notes, '');
    await ctrl('y');
    assert.equal((await draft()).form.notes, 'interno');
    await ctrl('z');
    await page.keyboard.down('Shift');
    await ctrl('z');
    await page.keyboard.up('Shift');
    assert.equal((await draft()).form.notes, 'interno');
    await page.click('[aria-label="Limpar anotações"]');
    assert.equal((await draft()).form.notes, '');
    await page.click('[aria-label="Desfazer anotações"]');
    assert.equal((await draft()).form.tratativa, markdown);
    await fill('input[placeholder="#5412345"]', '123');
    const pending = await draft();
    assert.equal(pending.form.ticket, '#123');
    assert.equal(pending.form.notes, 'interno');
    assert.equal(pending.userId, a);
    await page.waitForSelector('input[type=email]');
    assert.equal(await page.evaluate(()=>localStorage.getItem('deskhub_token')),null);
    // A new browser session keeps drafts but has no open Workspace tabs.
    const forgetTabs = () => page.evaluate(
      (user) => sessionStorage.removeItem('dh:workspace:1:' + user), a,
    );
    await forgetTabs();
    interrupted = false;
    await page.waitForSelector('input[type=email]');
    await page.type('input[type=email]', a + '@example.invalid');
    await page.type('input[type=password]', password);
    await page.click('button[type=submit]');
    await page.waitForSelector('dialog[open]');
    await wait('Rascunho recuperável');
    if (process.env.UI_SHOTS) {
      await page.evaluate(() =>
        Promise.all(
          document
            .querySelector('dialog')
            .getAnimations()
            .map((a) => a.finished),
        ),
      );
      await page.screenshot({ path: path.join(process.env.UI_SHOTS, 'recovery.png') });
    }
    await click('Recuperar depois');
    await page.waitForSelector('dialog[open]', { hidden: true });
    await click('Recuperar atendimento');
    await page.waitForSelector('dialog[open]');
    await page.keyboard.press('Escape');
    await page.waitForSelector('dialog[open]', { hidden: true });
    assert.deepEqual((await draft()).form, pending.form);
    await click('Recuperar atendimento');
    await page.waitForSelector('dialog[open]');
    await click('Recuperar atendimento');
    await page.waitForSelector('#attendance-form');
    assert.deepEqual((await draft()).form, pending.form);
    await fill('input[placeholder^="erro na"]', 'Última alteração');
    await page.waitForSelector('[data-workspace-phase="open"] [title="Copiar Descrição Completa"]');
    await page.click('[title="Copiar Descrição Completa"]');
    await page.waitForFunction(
      async () =>
        (await navigator.clipboard.readText()) ===
        'Auxílio referente Última alteração | referente ticket #123',
    );
    await click('Finalizar');
    await page.waitForSelector('#attendance-form', { hidden: true });
    const stored = await prisma.attendance.findUniqueOrThrow({ where: { id: pending.draftId } });
    assert.equal(stored.status, 'finalized');
    assert.equal(await page.evaluate(() => navigator.clipboard.readText()), pending.form.tratativa);
    assert.equal(stored.descricao, 'Última alteração');
    assert.equal(stored.tratativa, pending.form.tratativa);
    assert.equal(stored.notes, 'interno');
    const writes = [];
    const trackWrite = (req) => {
      if (req.url().startsWith(url + '/api/attendances') && req.method() !== 'GET')
        writes.push(req.method() + ' ' + req.url());
    };
    page.on('request', trackWrite);
    const card = await page.waitForFunction(() =>
      [...document.querySelectorAll('p')].find((p) => p.textContent === 'Última alteração'),
    );
    await card.evaluate((p) => p.click());
    await checkFinalizedLayout();
    await page.waitForSelector(editor + ' .dh-editor-heading');
    await page.focus(notes);
    await page.keyboard.type('bloqueado');
    await ctrl('z');
    // A consulta deve atravessar o intervalo de autosave sem gravar.
    await new Promise((resolve) => setTimeout(resolve, 1700));
    assert.equal(await page.$eval(notes, (el) => el.textContent), 'interno');
    if (process.env.FINAL_SHOTS) {
      await page.waitForFunction(
        () => !document.body.innerText.includes('Atendimento finalizado e tratativa copiada'),
      );
      await page.screenshot({ path: path.join(process.env.FINAL_SHOTS, 'finalizado.png') });
    }
    await page.click('[aria-label="Mostrar Markdown bruto — tratativa"]');
    await page.waitForSelector(editor + ' .dh-editor-heading', { hidden: true });
    await click('Copiar e fechar');
    await page.waitForSelector('#attendance-form', { hidden: true });
    page.off('request', trackWrite);
    assert.deepEqual(writes, []);
    assert.equal(await page.evaluate(() => navigator.clipboard.readText()), stored.tratativa);
    assert.equal(await draft(), null);
    const result = await fetch(url + '/api/attendances/search', {
      method: 'POST',
      headers: { ...require('./browserSession').headers(token(a)), 'Content-Type': 'application/json' },
      body: JSON.stringify({ query: 'tratativa:"Grupo de Produtos"' }),
    });
    assert.ok((await result.json()).items.some((row) => row.id === stored.id));
    assert.equal(await draft(), null);
    const create = { type: 'ticket', draftId: randomUUID(), category: 'Fiscal', companyName: 'Teste' };
    const first = await (await api(a, 'attendances', create)).json();
    assert.equal((await (await api(a, 'attendances', create)).json()).id, first.id);
    assert.equal((await api(b, 'attendances', create)).status, 409);
    const edit = (id, key) =>
      fetch(url + '/api/attendances/' + key, {
        method: 'PUT',
        headers: { ...require('./browserSession').headers(token(id)), 'Content-Type': 'application/json' },
        body: JSON.stringify({ notes: 'teste' }),
      });
    assert.equal((await edit(b, first.id)).status, 409);
    assert.equal((await edit(a, stored.id)).status, 409);
    assert.equal((await edit(a, first.id)).status, 200);
    const base = await prisma.attendance.findUniqueOrThrow({ where: { id: first.id } });
    const race = await Promise.all(
      ['aba 1', 'aba 2'].map((notes) =>
        fetch(url + '/api/attendances/' + first.id, {
          method: 'PUT',
          headers: { ...require('./browserSession').headers(token(a)), 'Content-Type': 'application/json' },
          body: JSON.stringify({ ...base, notes, base }),
        }),
      ),
    );
    assert.deepEqual(race.map((r) => r.status).sort(), [200, 409]);
    const winner = await race.find((r) => r.ok).json();
    assert.equal(
      (await prisma.attendance.findUniqueOrThrow({ where: { id: first.id } })).notes,
      winner.notes,
    );
    await click('Novo');
    await page.waitForSelector(editor);
    for (const [field, selector] of [
      ['notes', notes],
      ['tratativa', editor],
    ]) {
      await page.focus(selector);
      await page.waitForFunction((selector) => document.activeElement.matches(selector), {}, selector);
      await ctrl('a');
      await page.keyboard.sendCharacter('base');
      await page.keyboard.press('Backspace');
      await ctrl('z');
      assert.equal((await draft()).form[field], 'base');
      for (const [name, value] of [
        ['Mensagens', 'mensagem'],
        ['Rotas', 'rota'],
        ['Links', 'https://example.invalid'],

      ]) {
        await ctrl('a');
        await page.waitForFunction(() => getSelection().toString() === 'base');
        const target = field==='tratativa'?'Tratativa Final':'Anotações Internas';
        await page.click('button[aria-label="Hub — '+target+'"]')
        await page.evaluate(label=>[...document.querySelectorAll('.dh-menu:popover-open button')].find(b=>b.textContent.trim()===label).click(),name)
        await page.waitForSelector('.dh-menu:popover-open input')
        await page.keyboard.type('xyz');
        await page.keyboard.press('Enter');
        assert.equal((await draft()).form[field], value);
        await ctrl('z');
        assert.equal((await draft()).form[field], 'base');
        await ctrl('y');
        assert.equal((await draft()).form[field], value);
        await ctrl('z');
      }
      for (const [prefix, suffix] of [
        ['', 'fim'],
        ['início ', 'fim'],
        ['início ', ''],
        ['linha longa com rolagem\n'.repeat(60), 'fim'],
      ]) {
        await ctrl('a');
        await page.keyboard.sendCharacter(prefix + suffix);
        for (const char of suffix) await page.keyboard.press('ArrowLeft');
        await page.keyboard.type('/xyz', { delay: 25 });
        await page.waitForFunction(
          () =>
            document.querySelector('[role=listbox]')?.parentElement.querySelector('span.ml-auto')
              ?.textContent === '/xyz',
        );
        await page.keyboard.press('Enter');
        const inserted = prefix + 'mensagem' + suffix;
        assert.equal((await draft()).form[field], inserted);
        await ctrl('z');
        assert.equal((await draft()).form[field], prefix + '/xyz' + suffix);
        await ctrl('y');
        assert.equal((await draft()).form[field], inserted);
      }
      for (const [trigger, value] of [
        ['/', 'mensagem'],
        ['|', 'mensagem'],
        ['<', 'rota'],
        ['&', 'https://example.invalid'],
        [':', '🙂'],
      ]) {
        await ctrl('a');
        await page.keyboard.type(trigger + 'xyz', { delay: 25 });
        await page.waitForFunction(
          (text) =>
            document.querySelector('[role=listbox]')?.parentElement.querySelector('span.ml-auto')
              ?.textContent === text,
          {},
          trigger + 'xyz',
        );
        assert.ok(
          await page.$eval('[role=listbox]', (list) => {
            const box = list.parentElement.getBoundingClientRect();
            return box.top >= 0 && box.left >= 0 && box.right <= innerWidth && box.bottom <= innerHeight;
          }),
        );
        if (trigger === ':') await page.click('[role=listbox] li');
        else await page.keyboard.press(trigger === '|' ? 'Tab' : 'Enter');
        assert.equal((await draft()).form[field], value);
        await ctrl('z');
        assert.equal((await draft()).form[field], trigger + 'xyz');
        await ctrl('y');
        assert.equal((await draft()).form[field], value);
      }
    }
    assert.equal((await draft()).form.notes, '🙂');
    await require('./editor')(page, ctrl, url, browser);
    await page.click('.ws-tab[data-active=true] button[aria-label^="Fechar aba"]');
    await page.waitForSelector(editor, { hidden: true });
    await click('Tickets');
    await click('Novo');
    await page.waitForSelector(editor);
    await page.focus(editor);
    await ctrl('a');
    const reference = require('node:fs').readFileSync(
      path.resolve(__dirname, '../../frontend/tests/reference.txt'),
      'utf8',
    );
    const ticketText = '**ticket**  🌐\n' + reference + '\n  ';
    await page.keyboard.sendCharacter(ticketText);
    await page.click('[aria-label="Limpar tratativa"]');
    assert.equal((await draft()).form.tratativa, 'Modelo de ticket');
    await ctrl('z');
    assert.equal((await draft()).form.tratativa, ticketText);
    await fill('input[placeholder="#5412345"]', '987');
    const ticketDraft = await draft();
    assert.equal(ticketDraft.attendanceType, 'ticket');
    await forgetTabs();
    await page.reload();
    await page.waitForSelector('dialog[open]');
    await click('Recuperar atendimento');
    await page.waitForSelector(editor);
    assert.deepEqual((await draft()).form, ticketDraft.form);
    await page.evaluate(() => {
      Object.defineProperty(navigator, 'clipboard', { value: undefined, configurable: true });
      document.execCommand = () => false;
    });
    await click('Finalizar');
    const alert = '.ws-save-status[role="alert"] .ws-save-trigger';
    await page.waitForSelector(alert);
    await page.focus(alert);
    await wait('Tente novamente em Copiar e fechar');
    await page.keyboard.press('Escape');
    await checkFinalizedLayout();
    await page.click('[aria-label="Mostrar Markdown bruto — tratativa"]');
    assert.equal(
      await page.$eval(editor + ' .cm-line', (el) => el.textContent),
      ticketText.split('\n')[0],
    );
    const ticket = await prisma.attendance.findUniqueOrThrow({ where: { id: ticketDraft.draftId } });
    assert.equal(ticket.type, 'ticket');
    assert.equal(ticket.status, 'finalized');
    assert.equal(ticket.tratativa, ticketText);
    await page.click('.ws-tab[data-active=true] button[aria-label^="Fechar aba"]');
    await page.waitForSelector(editor, { hidden: true });
    await click('Novo');
    await page.waitForSelector(editor);
    const discarded = await draft();
    await forgetTabs();
    await page.reload();
    await page.waitForSelector('dialog[open]');
    await click('Descartar rascunho');
    await wait('Confirmar descarte');
    await click('Cancelar');
    await wait('Recuperar depois');
    assert.equal((await draft()).draftId, discarded.draftId);
    await click('Descartar rascunho');
    await click('Confirmar descarte');
    assert.equal(await draft(), null);
    assert.equal(await prisma.attendance.count({ where: { id: discarded.draftId } }), 0);
    if (process.env.FIREFOX_BIN) {
      const fx = await require('puppeteer').launch({
        browser: 'firefox',
        executablePath: process.env.FIREFOX_BIN,
      });
      try {
        const other = await fx.newPage();
        other.setDefaultTimeout(Number(process.env.DESKHUB_UI_TIMEOUT || 7500));
        await require('./viewport')(other,1360,920);
        await other.goto(url);
        await require('./browserSession').signIn(other,url,token(b));
        await other.evaluate(() => {
          document.documentElement.classList.add('dark');
        }, token(b));
        await other.reload();
        await other.waitForSelector('button .lucide-chevron-down');
        await other.evaluate(() =>
          document.querySelector('button .lucide-chevron-down').closest('button').click(),
        );
        for (const label of ['Configuracoes', 'KPI', 'Atendimentos', 'Novo']) {
          await other.waitForFunction(
            (name) =>
              Array.from(document.querySelectorAll('button')).some((el) => el.innerText.trim() === name),
            {},
            label,
          );
          await other.evaluate(
            (name) =>
              Array.from(document.querySelectorAll('button'))
                .filter((el) => el.innerText.trim() === name)
                .at(name === 'KPI' ? -1 : 0)
                .click(),
            label,
          );
          if (label === 'Atendimentos') {
            await other.waitForSelector('.dh-collapsed button');
            await other.click('.dh-collapsed button');
            await other.waitForSelector('input[aria-label="Pesquisa histórica"]', { visible: true });
            await other.type('input[aria-label="Pesquisa histórica"]', 'rejeicao 225');
            await other.waitForSelector('.dh-results mark');
            await other.keyboard.press('Escape');
            await other.waitForSelector('.dh-collapsed');
          }
          if (label === 'Configuracoes') await other.waitForSelector('button .lucide-target');
          if (label === 'KPI') {
            await other.waitForSelector('input[name=calls]');
            assert.equal(await other.$eval('input[name=calls]', (el) => el.value), '0');
          }
        }
        await other.waitForSelector(editor);
        await other.evaluate(() => document.documentElement.classList.add('dark'));
        await require('./editor')(
          other,
          async (key) => {
            await other.keyboard.down('Control');
            await other.keyboard.press(key);
            await other.keyboard.up('Control');
          },
          url,
          fx,
          false,
        );
        console.log('Firefox ESR validado');
      } finally {
        await fx.close();
      }
    }
  } catch (error) {
    console.error(
      await page.evaluate(() => [
        document.body.innerText.slice(0, 950),
        document.querySelector('[role=listbox]')?.parentElement.outerHTML.slice(0, 400),
      ]),
    );
    throw error;
  }
});
