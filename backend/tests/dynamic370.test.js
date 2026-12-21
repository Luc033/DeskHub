const test = require('node:test');
const assert = require('node:assert/strict');
const express = require('express');
const { randomUUID } = require('node:crypto');
const url = new URL(process.env.DATABASE_URL);
assert.equal(url.host, '127.0.0.1:5432');
assert.equal(url.pathname, '/deskhub_test');
process.env.JWT_SECRET = randomUUID();
const db = require('../src/lib/prisma');
const { issue } = require('../src/lib/sessions');
const { headers, signIn } = require('./browserSession');
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
for (const firefox of [false, true])
  test('Dinâmicas · ' + (firefox ? 'Firefox' : 'Chromium'), async (t) => {
    const id = randomUUID(),
      other = randomUUID();
    const app = express().use(express.json()).use(express.static('../frontend/dist'));
    let intercept;
    app.post('/api/studio/runtime/start', (req, res, next) => {
      if (!intercept) return next();
      const handler = intercept;
      intercept = null;
      handler(res, next);
    });
    app.use('/api', require('../src/routers/routes'));
    const server = app.listen(0, '127.0.0.1');
    await require('events').once(server, 'listening');
    const origin = 'http://127.0.0.1:' + server.address().port;
    // Opening Settings may lazily create the default config in this disposable DB.
    const existingConfig = await db.aiSetting.count();
    let browser;
    t.after(async () => {
      await browser?.close();
      await db.message.deleteMany({ where: { userId: other } });
      server.close();
      await db.attendance.deleteMany({ where: { userId: id } });
      await db.message.deleteMany({ where: { userId: id } });
      await db.link.deleteMany({ where: { userId: other } });
      await db.user.deleteMany({ where: { id: { in: [id, other] } } });
      if (!existingConfig) {
        await db.aiSetting.deleteMany({
          where: {
            id: 'ai_config',
            apiKey: null,
            openaiKey: null,
            groqKey: null,
            systemPrompt: null,
            model: 'gemini-2.5-flash',
          },
        });
      }
      await db.$disconnect();
    });
    for (const user of [id, other])
      await db.user.create({
        data: {
          id: user,
          name: 'Operador Teste',
          role: 'admin',
          email: user + '@example.invalid',
          password: '!',
          defaultTratativaPhone: 'Olá, ',
        },
      });
    const p0 = await db.descriptionShortcut.create({
      data: { userId: id, name: 'Rejeição NF-e', description: 'Rejeição XXX em NF-e', digit: 1 },
    });
    const token = await issue(id, null, 'Firefox / Linux');
    const request = (route, data, method = 'PUT', csrf = true) =>
      fetch(origin + '/api/' + route, {
        method,
        headers: {
          ...headers(token),
          'Content-Type': 'application/json',
          ...(csrf ? {} : { 'X-DeskHub-Request': '' }),
        },
        body: JSON.stringify(data),
      });
    const { example } = await import('../../frontend/src/automation/example.js');
    const { link } = await import('../../frontend/src/automation/engine.js');
    const vars = ['codigo_rejeicao', 'resolucao_rejeicao'].map((name) => ({
      id: randomUUID(),
      name,
      label: name,
      kind: 'slot',
    }));
    const text = 'Código {{codigo_rejeicao}} - {{resolucao_rejeicao}}';
    const msg = (title, content, command, userId = id) =>
      db.message.create({ data: { userId, title, topic: 'QA', content, command } });
    const base = await msg('Modelo', text, null);
    await msg('A', 'Mensagem A', 'rejeicao-528');
    await msg('B', 'Mensagem B', 'rejeicao-539');
    await msg('Privada', 'Não mostrar', 'rejeicao-528', other);
    const draft = {
      id: 'dynamic',
      name: 'Orientação dinâmica',
      type: 'both',
      trigger: 'shortcut',
      shortcut: p0.id,
      order: 1,
      first: 'base',
      nodes: example(p0, base.id, vars),
    };
    const body = {
      vars,
      version: 1,
      revision: 0,
      flows: [{ draft }],
      activate: draft.id,
      bindings: {
        [base.id]: { text, spans: vars.map((v) => link(v, text.indexOf('{{' + v.name))) },
      },
    };
    const saved = await request('studio', body);
    assert.equal(saved.status, 200);
    assert.equal((await saved.json()).hub.length, 3);
    browser = await require('./qaBrowser')(firefox);
    const delay = {
      id: 'waittest',
      name: 'Espera QA',
      type: 'both',
      trigger: 'manual',
      order: 2,
      first: 'timer',
      nodes: [
        { id: 'timer', kind: 'delay', duration: 2, unit: 's', parts: [], next: 'write' },
        {
          id: 'write',
          kind: 'action',
          field: 'notes',
          mode: 'fill',
          parts: [{ kind: 'text', text: 'Executada' }],
          next: 'end',
        },
      ],
    };
    const activateDelay = (duration) =>
      request('studio', {
        ...body,
        revision: 1,
        activate: delay.id,
        flows: [
          { draft },
          { draft: { ...delay, nodes: [{ ...delay.nodes[0], duration }, delay.nodes[1]] } },
        ],
      });
    assert.equal((await activateDelay(61)).status, 400);
    assert.equal((await activateDelay(2)).status, 200);
    const p = await browser.newPage();
    p.setDefaultTimeout(14000);
    const errors = [];
    p.on('pageerror', (e) => errors.push(e.message));
    const resize = (w, h) => require('./viewport')(p, w, h);
    await resize(1680, 960);
    await signIn(p, origin, token);
    await p.goto(origin);
    await p.evaluate(() => {
      window.copied = [];
      Object.defineProperty(navigator, 'clipboard', {
        configurable: true,
        value: { writeText: async (text) => window.copied.push(text) },
      });
    });
    async function click(text) {
      const b = await p.waitForFunction(
        (s) =>
          [...document.querySelectorAll('button')].find(
            (el) => el.innerText.trim() === s && !el.disabled && el.getClientRects().length,
          ),
        {},
        text,
      );
      await b.evaluate((el) => el.click());
    }
    async function shot(name) {
      if (!process.env.EVIDENCE || firefox) return;
      await wait(350);
      await p.screenshot({ path: process.env.EVIDENCE + '/' + name + '.png' });
    }
    await p.waitForSelector('button .lucide-chevron-down');
    await p.evaluate(() =>
      [...document.querySelectorAll('button')]
        .find((b) => b.textContent.includes('Operador'))
        .click(),
    );
    await click('Configuracoes');
    await click('Automações e Hub');
    await p.waitForSelector('[data-node=select]');
    p.on('dialog', async (d) => d.accept());
    for (const node of ['gate', 'number', 'command', 'message']) {
      await p.click('[data-node=' + node + ']');
      await shot('370-' + node);
    }
    await click('Testar');
    await p.type('.dh-config [data-confirmation]', 'Rejeição 528 em NF-e');
    await click('Simular');
    await p.waitForFunction(() =>
      document.querySelector('.dh-config').textContent.includes('Mensagem A'),
    );
    await p.evaluate(() => (document.querySelectorAll('details.dh-result').item(5).open = true));
    await p.evaluate(() =>
      document.querySelectorAll('details.dh-result').item(5).scrollIntoView({ block: 'center' }),
    );
    await shot('370-simulador');
    await click('Configuração');
    await click('Aguardar');
    await p.waitForSelector('.dh-wait');
    await shot('380-aguardar');
    await p.click('.dh-board [title=Desfazer]');
    await click('+ Múltiplos casos');
    await shot('370-casos');
    await p.click('.dh-board header button');
    await p.waitForSelector('.dh-problems');
    await shot('370-validacao');
    await p.click('.dh-board header button');
    await p.click('.dh-board [title=Desfazer]');
    await click('+ Definir variável');
    await shot('370-variavel');
    await p.click('.dh-board [title=Desfazer]');
    await click('Variáveis');
    await p.waitForSelector('.dh-vars');
    await shot('370-variaveis');
    await click('Atendimentos');
    await p.waitForSelector('.dh-collapsed');
    await click('Novo');
    await p.waitForSelector('#attendance-client');
    await wait(700);
    const focused = () => p.evaluate(() => document.activeElement.dataset.field);
    assert.equal(await focused(), 'clientName');
    await p.keyboard.type('Mariana');
    const stateOfRun = () =>
      p.evaluate(
        () => document.querySelector('button[aria-label*=" · Bloco "]')?.title || 'Sem bloco',
      );
    const waitFlow = async () => {
      await p.click('[title="Automações"]');
      await click('Espera QA');
      await p.waitForSelector('[aria-label^="Aguardando ·"]').catch(async (e) => {
        throw Error('Início da espera - ' + (await stateOfRun()), { cause: e });
      });
    };
    await waitFlow();
    await shot('380-espera');
    assert.ok(!(await p.evaluate(() => document.body.innerText.includes('Executada'))));
    await p.click('[aria-label="Cancelar automação"]');
    await p.waitForSelector('[aria-label^="Cancelada"]');
    await wait(500);
    await waitFlow();
    await p.focus('#attendance-client');
    await p.keyboard.type('x');
    await p.waitForSelector('[aria-label^="Cancelada"]');
    await p.keyboard.press('Backspace');
    await wait(500);
    await waitFlow();
    await p.click('.ws-minimize');
    await p.waitForSelector('.ws-dock');
    await wait(1800);
    await p.click('.ws-dock');
    await wait(850);
    await p
      .waitForFunction(() => document.body.innerText.includes('Executada'))
      .catch(async (e) => {
        throw Error('Retomada - ' + (await stateOfRun()), { cause: e });
      });
    await p.evaluate(() => {
      window.longTasks = [];
      window.qaMutations = 0;
      window.qaMutationObserver = new MutationObserver(()=>window.qaMutations++);
      window.qaMutationObserver.observe(document.querySelector('#attendance-form'),{childList:true,subtree:true,characterData:true});
      if (PerformanceObserver.supportedEntryTypes.includes('longtask')) {
        window.qaObserver = new PerformanceObserver((list) =>
          window.longTasks.push(...list.getEntries().map((e) => e.duration)),
        );
        window.qaObserver.observe({ type: 'longtask' });
      }
    });
    await p.waitForSelector('[data-workspace-phase="open"]');
    await p.click('[title="Atalhos de descrição"]');
    await p.waitForSelector('#ds-menu:popover-open [role=option]:enabled');
    await p.click('#ds-menu [role=option]:enabled');
    const selection = () =>
      p.waitForFunction(() => {
        const el = document.activeElement;
        return (
          el.id === 'attendance-description' &&
          el.value.slice(el.selectionStart, el.selectionEnd) === 'XXX'
        );
      });
    await selection().catch(async (e) => {
      await shot('falha-selecao');
      throw Error(
        'Seleção - ' +
          (await stateOfRun()) +
          ' - ' +
          (await p.evaluate(() => document.activeElement?.id)),
        { cause: e },
      );
    });
    await p.keyboard.type('528');
    await p.keyboard.press('Tab');
    const ready = () =>
      p.waitForFunction(() =>
        [...document.querySelectorAll('button')].some(
          (b) => b.textContent === 'Recalcular' && !b.disabled,
        ),
      );
    await ready();
    await p.focus('#tratativa-textarea');
    await p.keyboard.press('End');
    const cpu = !firefox && p.metrics ? await p.metrics() : null;
    const typingStart = performance.now();
    await p.keyboard.type(' manual');
    await p.evaluate(
      () =>
        new Promise((resolve) =>
          requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
        ),
    );
    console.log({
      typingToFramesMs: performance.now() - typingStart,
      taskMs: cpu ? ((await p.metrics()).TaskDuration - cpu.TaskDuration)*1000 : null,
      domBatches: await p.evaluate(()=>{window.qaMutationObserver.disconnect();return window.qaMutations}),
      longTasks: await p.evaluate(() => {
        window.qaObserver?.disconnect();
        return window.qaObserver ? window.longTasks : null;
      }),
    });
    const copy = async (expected) => {
      await p.click('[aria-label="Copiar Tratativa Final"]');
      await p.waitForFunction((s) => window.copied.at(-1) === s, {}, expected);
    };
    await copy('Código 528 - Mensagem A manual');
    await shot('370-atendimento');
    const replace = async (code) => {
      await p.focus('#attendance-description');
      await p.$eval('#attendance-description', (el) => el.setSelectionRange(9, 12));
      await p.keyboard.type(code);
      await p.keyboard.press('Tab');
    };
    const delayed = new Promise((resolve) => {
      intercept = (_, next) => resolve(next);
    });
    await replace('539');
    const release = await Promise.race([delayed, wait(6000).then(() => null)]);
    assert.ok(release);
    intercept = (res) => res.status(503).json({ error: 'Falha de comunicação simulada' });
    await replace('629');
    await p.waitForFunction(() =>
      document.body.innerText.includes('Falha de comunicação simulada'),
    );
    // Deliver the delayed request only after the replacement has actually failed.
    release();
    await wait(350);
    assert.equal(
      await p.$eval('#attendance-description', (el) => el.value),
      'Rejeição 629 em NF-e',
    );
    await shot('370-comunicacao');
    await replace('539');
    await ready().catch(async (cause) => {
      const status = await p.evaluate(() => document.querySelector('[role="status"] .dh-trigger')?.title);
      throw Error('Retomada após falha de comunicação - ' + status, { cause });
    });
    await copy('Código 539 - Mensagem B manual');
    await click('Desfazer automação');
    await click('Vínculo pendente · Recalcular');
    await ready();
    await copy('Código 539 - Mensagem B manual');
    await p.waitForSelector('[data-internal-id]');
    await wait(2200);
    const row = await db.attendance.findFirstOrThrow({ where: { userId: id } });
    assert.equal(JSON.parse(row.automationMeta).dynamic.source, 'Rejeição 539 em NF-e');
    await p.reload();
    await p.waitForSelector('[data-attendance-open=restore]');
    await p.waitForSelector('#attendance-description');
    await wait(800);
    await ready();
    await replace('999');
    await p.waitForFunction(() => document.body.innerText.includes('Nenhuma correspondência'));
    await shot('370-ausente');
    await msg('A2', 'Duplicada', 'REJEICAO-528');
    await replace('528');
    await p.waitForFunction(() => document.body.innerText.includes('Comando duplicado'));
    await shot('370-duplicado');
    await replace('539');
    await ready();
    await p.evaluate(() => {
      window.copied = [];
      Object.defineProperty(navigator, 'clipboard', {
        configurable: true,
        value: { writeText: async (text) => window.copied.push(text) },
      });
    });
    // A resposta de uma automação iniciada em A chega com B em primeiro plano.
    const late = new Promise((resolve) => {
      intercept = (_, next) => resolve(next);
    });
    await replace('539');
    // Mesmo código não dispara confirmação. Solicitar explicitamente a atualização.
    await click('Recalcular');
    const deliver = await Promise.race([late, wait(6000).then(() => null)]);
    assert.ok(deliver);
    await p.click('.ws-new');
    await click('Novo ticket');
    await p.waitForFunction(() => document.querySelectorAll('.ws-tab').length === 2);
    await wait(400);
    await p.focus('#attendance-client');
    await p.keyboard.type('Teste B');
    deliver();
    await wait(700);
    assert.equal(await p.evaluate(() => document.activeElement.value), 'Teste B');
    await p.evaluate(() => document.querySelector('.ws-tab [role=tab]').click());
    await ready();
    await click('Finalizar');
    await p.waitForFunction(
      () =>
        document.querySelectorAll('.ws-tab').length === 1 &&
        document.querySelector('#attendance-client')?.value === 'Teste B',
    );
    await wait(1600);
    assert.equal(await db.attendance.count({ where: { userId: id, status: 'in_progress' } }), 1);
    const final = await db.attendance.findUniqueOrThrow({ where: { id: row.id } });
    assert.equal(
      JSON.parse(final.automationMeta).snapshot.tratativa,
      'Código 539 - Mensagem B manual',
    );
    const remaining=await db.attendance.findFirstOrThrow({where:{userId:id,status:'in_progress'}});
    await p.focus('#tratativa-textarea');
    await p.keyboard.type('Encerrado');
    await waitFlow();
    await click('Finalizar');
    await p.waitForSelector('.ws-bar',{hidden:true});
    await wait(2100);
    const closed=await db.attendance.findUniqueOrThrow({where:{id:remaining.id}});
    assert.equal(closed.status,'finalized');
    assert.notEqual(closed.notes,'Executada');
    assert.deepEqual(errors, []);
  });
