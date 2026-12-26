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
for (const { firefox, multi, auto, reverse } of [
  { firefox: false, multi: false },
  { firefox: true, multi: false },
  { firefox: false, multi: true },
  { firefox: false, auto: true },
  { firefox: true, auto: false },
  ...[true, false].flatMap(auto => [false, true].map(reverse => ({
    firefox: reverse, auto, reverse,
  }))),
])
  test('Dinâmicas · ' + (auto !== undefined ? 'NF-e automática=' + auto + (reverse === undefined ? '' : ' 539 invertida=' + reverse) : multi ? 'Hub múltiplo' : firefox ? 'Firefox' : 'Chromium'), async (t) => {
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
    const fiscal = reverse !== undefined;
    const first = fiscal ? '539' : multi ? '481' : '528';
    const description = (code) =>
      multi ? 'rejeição ' + code + ' em nota fiscal' : 'Rejeição ' + code + ' em NF-e';
    const prefix = multi ? 'rej-' : 'rejeicao-';
    const p0 = await db.descriptionShortcut.create({
      data: { userId: id, name: 'Rejeição NF-e', description: description('XXX'), digit: 1 },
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
    if (multi)
      vars.push({ id: randomUUID(), name: 'titulo_rejeicao', label: 'Título', kind: 'slot' });
    const text = multi
      ? `Olá, tudo bem?

Me chamo {{usuario}} e, conforme conversamos por telefone, pudemos verificar que a nota fiscal retornou:

{{titulo_rejeicao}}

Orientamos como corrigir a nota fiscal e questão foi resolvida.

{{resolucao_rejeicao}}

Esperamos que tenha ficado satisfeito(a) com o nosso atendimento.

Se precisar de qualquer coisa, estamos à disposição!`
      : 'Código {{codigo_rejeicao}} - {{resolucao_rejeicao}}';
    const msg = (title, content, command, userId = id) =>
      db.message.create({ data: { userId, title, topic: 'QA', content, command } });
    const base = await msg('Modelo', text, null);
    const title = (code) => fiscal ? 'Duplicidade' : '[REJEIÇÃO] ' + code + ' - Teste';
    const expected = (code, letter) =>
      (multi
        ? text
            .replace('{{usuario}}', 'Operador Teste')
            .replace('{{titulo_rejeicao}}', title(code))
            .replace('{{resolucao_rejeicao}}', 'Mensagem ' + letter)
        : 'Código ' + code + ' - Mensagem ' + letter) + ' manual';
    const content = fiscal ? 'Ver {{codigo_rejeicao}}' : auto === undefined ? 'Mensagem A' : 'Mensagem A {{codigo_rejeicao}}';
    const message = await msg(title(first), content, prefix + first);
    await msg(title(fiscal ? '528' : '539'), 'Mensagem B', prefix + (fiscal ? '528' : '539'));
    await msg('Privada', 'Não mostrar', prefix + first, other);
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
    if (multi) {
      draft.nodes[3].method = 'between';
      draft.nodes[4].parts[0].text = prefix;
    }
    if (multi || auto !== undefined) {
      const lookup = draft.nodes[5];
      lookup.results = [
        { id: 'content', property: 'value', slot: vars[1].id, name: 'orientacao' },
        { id: 'title', property: 'title', slot: vars[multi ? 2 : 0].id, name: 'titulo' },
      ];
      if (reverse) lookup.results.reverse();
      delete lookup.slot;
      delete lookup.name;
    }
    const body = {
      vars,
      version: 1,
      revision: 0,
      flows: [{ draft }],
      activate: draft.id,
      bindings: {
        [base.id]: {
          text,
          spans: [...vars, { name: 'usuario', id: 'usuario' }]
            .filter((v) => text.includes('{{' + v.name))
            .map((v) => link(v, text.indexOf('{{' + v.name)))
            .sort((a, b) => a.from - b.from),
        },
      },
    };
    if (auto !== undefined) {
      draft.autoUpdateVariables = auto;
      body.bindings[message.id] = { text: content, spans: [link(vars[0], content.indexOf('{{'))] };
    }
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
    const profile=!firefox && !!process.env.DH_PROFILE;
    if(profile)await p.evaluateOnNewDocument(()=>{
      window.qaCommits=0;
      window.__REACT_DEVTOOLS_GLOBAL_HOOK__={supportsFiber:true,inject:()=>1,onCommitFiberRoot:()=>{window.qaCommits++},onCommitFiberUnmount:()=>{},onPostCommitFiberRoot:()=>{}};
    });
    if (fiscal && !auto) await p.evaluateOnNewDocument(() => localStorage.setItem('deskhub_theme', 'dark'));
    await p.goto(origin);
    await p.evaluate(() => {
      window.copied = [];
      Object.defineProperty(navigator, 'clipboard', {
        configurable: true,
        value: { writeText: async (text) => window.copied.push(text) },
      });
    });
    async function click(text) {
      if (['Desvincular','Desfazer automação','Recalcular','Cancelar execução'].includes(text)) await p.click('.dh-bot');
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
      if (
        !process.env.EVIDENCE ||
        firefox ||
        (multi && name.startsWith('370-') && !['370-message', '370-simulador'].includes(name))
      )
        return;
      if (multi) name = 'hub-' + name;
      await wait(350);
      await p.screenshot({ path: process.env.EVIDENCE + '/' + name + '.png' });
    }
    async function openStudio() {
      await p.waitForSelector('button .lucide-chevron-down');
      await p.evaluate(() =>
        [...document.querySelectorAll('button')]
          .find((b) => b.textContent.includes('Operador'))
          .click(),
      );
      await click('Configuracoes');
      await click('Automações e Hub');
      await p.waitForSelector('[data-node=select]');
    }
    await openStudio();
    p.on('dialog', async (d) => d.accept());
    const toggle = '[role="switch"][aria-label="Atualizar variáveis automaticamente"]';
    await p.waitForSelector(toggle);
    const checked = () => p.$eval(toggle, el => el.getAttribute('aria-checked'));
    assert.equal(await checked(), String(auto !== false));
    assert.equal((await p.$$(toggle)).length, 1);
    const capture = async (name) => {
      if (!fiscal || !process.env.QA_3111) return;
      await wait(300);
      await p.screenshot({path: process.env.QA_3111 + '/' + name + '-' + auto + '-' + reverse + '.png'});
    };
    await p.focus(toggle);
    if (fiscal) {
      await resize(reverse ? 1280 : 1440, reverse ? 800 : 900);
      await p.$eval(toggle, el => el.scrollIntoView({ block: 'center' }));
      await capture('switch');
      await resize(1680, 960);
    }
    await p.keyboard.press('Space');
    assert.equal(await checked(), String(auto === false));
    await p.keyboard.press('Space');
    assert.equal(await checked(), String(auto !== false));
    for (const node of ['gate', 'number', 'command', 'message']) {
      await p.click('[data-node=' + node + ']');
      await shot('370-' + node);
      if (node === 'message' && process.env.EVIDENCE && !firefox) {
        await p.$eval('.hub-results', (el) => el.scrollIntoView({ block: 'start' }));
        await shot('resultados');
        if (multi) {
          await p.$eval('.hub-results section:last-of-type', (el) =>
            el.scrollIntoView({ block: 'center' }),
          );
          await shot('titulo');
        }
      }
    }
    if (multi && process.env.EVIDENCE) {
      for (const label of ['Propriedade', 'Publicar em']) {
        const selector = '.hub-results [aria-label="' + label + '"]';
        await p.click(selector);
        await shot(label === 'Propriedade' ? 'propriedades' : 'destinos');
        await p.keyboard.press('Escape');
      }
      await p.click('.hub-results [aria-label="Propriedade"]');
      await p.click('[data-choice="topic"]');
      await p.click('[aria-label="Catálogo"]');
      await p.click('[data-choice="Link"]');
      await p.click('.dh-board header button');
      await shot('incompativel');
      await p.click('.dh-board header button');
      await p.click('.dh-board [title=Desfazer]');
      await p.click('.dh-board [title=Desfazer]');
    }
    await click('Testar');
    await p.type('.dh-config [data-confirmation]', description(first));
    await click('Simular');
    await p.waitForFunction(s =>
      document.querySelector('.dh-config').textContent.includes(s), {},
      fiscal ? (auto ? 'Ver Duplicidade' : 'Ver 539') : 'Mensagem A',
    );
    await p.evaluate(() => document.querySelectorAll('.sim-step > button').item(5).click());
    await p.evaluate(() =>
      document.querySelectorAll('.sim-step').item(5).scrollIntoView({ block: 'center' }),
    );
    await capture('simulador');
    await shot('370-simulador');
    if(multi && process.env.EVIDENCE){
      await click('Cenário');
      await p.click('.dh-config [data-confirmation]',{clickCount:3});
      await p.keyboard.type(description('539'));
      await click('Simular');
      await p.waitForFunction(()=>document.querySelector('.dh-config').textContent.includes('Mensagem B'));
      await p.evaluate(()=>document.querySelectorAll('.sim-step').item(5).scrollIntoView({block:'center'}));
      await shot('simulador-539');
    }
    await click('Cenário');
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
        () => document.querySelector(".dh-bot")?.dataset.runState || 'Sem bloco',
      );
    const waitFlow = async () => {
      await p.click('button[aria-label="Automações"]');
      await click('Espera QA');
      await p.waitForSelector('[data-run-state="waiting"]').catch(async (e) => {
        throw Error('Início da espera - ' + (await stateOfRun()), { cause: e });
      });
    };
    await waitFlow();
    await shot('380-espera');
    assert.ok(!(await p.evaluate(() => document.body.innerText.includes('Executada'))));
    await click('Cancelar execução');
    await p.waitForSelector('[data-run-state="cancelled"]');
    await wait(500);
    await waitFlow();
    await p.focus('#attendance-client');
    await p.keyboard.type('x');
    await p.waitForSelector('[data-run-state="cancelled"]');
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
      window.qaMutationObserver = new MutationObserver(() => window.qaMutations++);
      window.qaMutationObserver.observe(document.querySelector('#attendance-form'), {
        childList: true,
        subtree: true,
        characterData: true,
      });
      if (PerformanceObserver.supportedEntryTypes.includes('longtask')) {
        window.qaObserver = new PerformanceObserver((list) =>
          window.longTasks.push(...list.getEntries().map((e) => e.duration)),
        );
        window.qaObserver.observe({ type: 'longtask' });
      }
    });
    await p.waitForSelector('[data-workspace-phase="open"]');
    if (multi) {
      await p.focus('#tratativa-textarea');
      await p.keyboard.type('Teste');
    }
    await p.click('[title="Atalhos de descrição"]');
    await p.waitForSelector('#ds-menu:popover-open [role=option]:enabled');
    await p.click('#ds-menu [role=option]:enabled');
    if (multi) {
      await p.waitForSelector('dialog.dh-approval[open]');
      await shot('confirmacao');
      assert.ok(await p.$eval('dialog[open]', (el) => el.scrollWidth <= el.clientWidth));
      await click('Substituir conteúdo');
    }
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
    if (multi) {
      await shot('preenchimento');
      assert.ok(!(await p.$('[data-run-state="completed"]')));
    }
    if(profile)await p.evaluate(()=>{window.qaCommits=0;performance.clearResourceTimings()});
    await p.keyboard.type(first);
    await p.keyboard.press('Tab');
    const ready = () => p.waitForSelector('.dh-bot[data-linked="true"][data-busy="false"]');
    await ready();
    if(profile){
      const metrics=await p.evaluate(()=>{
        const calls=performance.getEntriesByType('resource').filter(r=>r.name.endsWith('/runtime/lookup'));
        return {commits:window.qaCommits,calls:calls.length,bytes:calls[0]?.decodedBodySize,latency:calls[0]?.duration};
      });
      console.log({multi,...metrics});
      assert.equal(metrics.calls,1);
    }
    await p.focus('#tratativa-textarea');
    await p.keyboard.down('Control');
    await p.keyboard.press('End');
    await p.keyboard.up('Control');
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
      taskMs: cpu ? ((await p.metrics()).TaskDuration - cpu.TaskDuration) * 1000 : null,
      domBatches: await p.evaluate(() => {
        window.qaMutationObserver.disconnect();
        return window.qaMutations;
      }),
      longTasks: await p.evaluate(() => {
        window.qaObserver?.disconnect();
        return window.qaObserver ? window.longTasks : null;
      }),
    });
    const copy = async (expected) => {
      await p.click('[aria-label="Copiar Tratativa Final"]');
      await p.waitForFunction((s) => window.copied.at(-1) === s, {}, expected).catch(async cause=>{
        throw Error('Cópia não corresponde ao resultado - '+await stateOfRun(),{cause});
      });
    };
    if (auto !== undefined) {
      const value = auto ? title(first) : first;
      await copy('Código ' + value + (fiscal ? ' - Ver ' : ' - Mensagem A ') + value + ' manual');
      await capture('atendimento');
      if (fiscal) {
        await click('Finalizar');
        await p.waitForSelector('.ws-bar', { hidden: true });
        const closed = await db.attendance.findFirstOrThrow({where:{userId:id,status:'finalized'}});
        const expectedText = 'Código ' + value + ' - Ver ' + value + ' manual';
        assert.equal(JSON.parse(closed.automationMeta).snapshot.tratativa, expectedText);
        await db.message.update({where:{id:message.id},data:{content:'Conteúdo posterior'}});
        await p.reload();
        await openStudio();
        await p.waitForSelector(toggle);
        await p.focus(toggle);
        await p.keyboard.press('Space');
        const savedResponse = p.waitForResponse(r =>
          new URL(r.url()).pathname === '/api/studio' && r.request().method() === 'PUT');
        await click('Salvar automação');
        assert.equal((await savedResponse).status(), 200);
        await p.reload();
        await openStudio();
        await p.waitForSelector(toggle);
        assert.equal(await checked(), String(!auto));
        const history = await db.attendance.findUniqueOrThrow({where:{id:closed.id}});
        assert.equal(history.automationMeta, closed.automationMeta);
        assert.equal(history.tratativa, closed.tratativa);
      }
      assert.deepEqual(errors, []);
      return;
    }
    await copy(expected(first, 'A'));
    if (multi) {
      await p.waitForSelector('[data-run-state="completed"]');
      await shot('concluida');
      await p.click('.dh-bot');
      await p.waitForSelector('.dh-central summary');
      await p.click('.dh-central summary');
      await shot('central');
      await p.keyboard.press('Escape');
      await click('Desvincular');
      await p.waitForSelector('dialog[open]');
      await p.click('dialog[open] button:last-child');
      await p.waitForFunction(() => !document.querySelector('.dh-bot[data-linked="true"]'));
      await copy(expected(first, 'A'));
      await click('Desfazer automação');
      await ready();
    }
    if (multi) {
      await shot('restaurada');
      await resize(860, 740);
      await p.evaluate(() => document.documentElement.classList.add('dark'));
      await shot('compacta');
      for (const width of [390, 768, 1024, 1280]) {
        await resize(width, 800);
        await p.waitForFunction(
          () => document.querySelector('.dh-automation-header').clientWidth > 0,
        );
        assert.ok(
          await p.$eval('.dh-automation-header', (el) => el.scrollWidth <= el.clientWidth + 1),
          'Barra em ' + width,
        );
      }
      await p.evaluate(() => document.documentElement.classList.remove('dark'));
      await resize(1680, 960);
    }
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
    if (multi) await shot('execucao');
    intercept = (res) => res.status(503).json({ error: 'Falha de comunicação simulada' });
    await replace('629');
    await p.waitForFunction(() =>
      document.body.innerText.includes('Falha de comunicação simulada'),
    );
    // Deliver the delayed request only after the replacement has actually failed.
    release();
    await wait(350);
    assert.equal(await p.$eval('#attendance-description', (el) => el.value), description('629'));
    await shot('370-comunicacao');
    await replace('539');
    await ready().catch(async (cause) => {
      const status = await p.evaluate(
        () => document.querySelector(".dh-bot")?.dataset.runState,
      );
      throw Error('Retomada após falha de comunicação - ' + status, { cause });
    });
    await copy(expected('539', 'B'));
    await click('Desfazer automação');
    await p.waitForSelector('[data-run-state="pending"]');
    if (multi) await shot('pendente');
    await click('Recalcular');
    await ready();
    await copy(expected('539', 'B'));
    await p.waitForSelector('[data-internal-id]');
    await wait(2200);
    const row = await db.attendance.findFirstOrThrow({ where: { userId: id } });
    assert.equal(JSON.parse(row.automationMeta).dynamic.source, description('539'));
    await p.reload();
    await p.evaluate(() => {
      window.copied = [];
      Object.defineProperty(navigator, 'clipboard', {
        configurable: true,
        value: { writeText: async (text) => window.copied.push(text) },
      });
    });
    await p.waitForSelector('[data-attendance-open=restore]');
    await p.waitForSelector('#attendance-description');
    await wait(800);
    await ready();
    if (multi) {
      intercept = (res) =>
        res.status(503).json({ code: 'timeout', error: 'Tempo limite excedido.' });
      await click('Recalcular');
      await p.waitForSelector('[data-run-state="timeout"]');
      await p.click('.dh-bot');
      await p.waitForSelector('.dh-central summary');
      assert.ok(await p.$eval('.dh-central',el=>el.innerText.includes('Vínculo pendente') && el.innerText.includes('Tempo esgotado')));
      await shot('timeout');
      await p.keyboard.press('Escape');
      await p.click('[aria-label="Copiar Tratativa Final"]');
      assert.equal(await p.evaluate(() => window.copied.length), 0);
      await click('Recalcular');
      await ready();
      await copy(expected('539', 'B'));
    }
    await replace('999');
    await p.waitForFunction(() => document.body.innerText.includes('Nenhuma correspondência')).catch(async cause=>{
      throw Error('Consulta sem correspondência - '+await stateOfRun(),{cause});
    });
    await shot('370-ausente');
    await msg('A2', 'Duplicada', prefix.toUpperCase() + first);
    await replace(first);
    await p.waitForFunction(() => document.body.innerText.includes('Comando duplicado')).catch(async cause=>{
      throw Error('Consulta com duplicidade - '+await stateOfRun(),{cause});
    });
    await shot('370-duplicado');
    await replace('539');
    await ready();

    // A resposta de uma automação iniciada em A chega com B em primeiro plano.
    const late = new Promise((resolve) => {
      intercept = (_, next) => resolve(next);
    });
    await replace('539');
    // A resposta é retida antes de chegar ao servidor. Aguarde o autosave para
    // testar a troca de abas sem misturar uma mudança de revisão nessa janela.
    await p.waitForFunction(() => document.querySelector('.ws-save-trigger')?.getAttribute('aria-label') === 'Salvo');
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
    assert.equal(await stateOfRun(), 'completed', 'O recálculo iniciado na primeira aba deve terminar antes da finalização.');
    await click('Finalizar');
    await p.waitForSelector('.ws-dock');
    assert.equal(await p.$('[data-attendance-open]'), null);
    await p.click('.ws-dock');
    await p.waitForFunction(
      () =>
        document.querySelectorAll('.ws-tab').length === 1 &&
        document.querySelector('#attendance-client')?.value === 'Teste B',
    ).catch(async cause=>{
      const context = await p.evaluate(()=>({
        tabs:document.querySelectorAll('.ws-tab').length,
        saving:document.querySelector('.ws-save-trigger')?.getAttribute('aria-label'),
        client:document.querySelector('#attendance-client')?.value
      }));
      throw Error('Finalização da primeira aba - '+JSON.stringify(context),{cause});
    });
    await wait(1600);
    assert.equal(await db.attendance.count({ where: { userId: id, status: 'in_progress' } }), 1);
    const final = await db.attendance.findUniqueOrThrow({ where: { id: row.id } });
    assert.equal(JSON.parse(final.automationMeta).snapshot.tratativa, expected('539', 'B'));
    const remaining = await db.attendance.findFirstOrThrow({
      where: { userId: id, status: 'in_progress' },
    });
    if (multi) {
      await p.click('.dh-bot');
      await click('Gerenciar automações');
      await p.waitForSelector('.dh-board');
      await shot('gerenciar');
      await p.click('.ws-dock');
      await p.waitForSelector('#attendance-client');
      assert.equal(await p.$eval('#attendance-client', el=>el.value),'Teste B');
    }
    await p.focus('#tratativa-textarea');
    await p.keyboard.type('Encerrado');
    await waitFlow();
    await click('Finalizar');
    await p.waitForSelector('.ws-bar', { hidden: true });
    await wait(2100);
    const closed = await db.attendance.findUniqueOrThrow({ where: { id: remaining.id } });
    assert.equal(closed.status, 'finalized');
    assert.notEqual(closed.notes, 'Executada');
    assert.deepEqual(errors, []);
  });
