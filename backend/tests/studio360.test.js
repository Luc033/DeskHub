const test = require('node:test');
const assert = require('node:assert/strict');
test('contrato da API coincide com o motor distribuído', () => {
  const fs = require('node:fs');
  const read = (file) => fs.readFileSync(file, 'utf8').replaceAll('\r', '');
  assert.equal(read('../frontend/src/automation/engine.js'), read('src/lib/engine.mjs'));
});
const express = require('express');
const { randomUUID } = require('node:crypto');
const url = new URL(process.env.DATABASE_URL);
assert.equal(url.host, '127.0.0.1:5432');
assert.equal(url.pathname, '/deskhub_test');
process.env.JWT_SECRET = randomUUID();
const db = require('../src/lib/prisma');
const { issue, verify } = require('../src/lib/sessions');
const { headers, signIn } = require('./browserSession');
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
for (const firefox of [false, true])
  test('Studio · ' + (firefox ? 'Firefox' : 'Chromium'), async (t) => {
    const id = randomUUID(),
      other = randomUUID();
    const app = express().use(express.json()).use(express.static('../frontend/dist'));
    app.use('/api', require('../src/routers/routes'));
    const server = app.listen(0, '127.0.0.1');
    await require('events').once(server, 'listening');
    const origin = 'http://127.0.0.1:' + server.address().port;
    let browser;
    t.after(async () => {
      await browser?.close();
      server.close();
      await db.attendance.deleteMany({ where: { userId: id } });
      await db.message.deleteMany({ where: { userId: id } });
      await db.link.deleteMany({ where: { userId: other } });
      await db.user.deleteMany({ where: { id: { in: [id, other] } } });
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
    const second = verify(await issue(id, null, 'Edge / Windows')).jti;
    const third = verify(await issue(id, null, 'Safari / iPhone')).jti;
    const foreign = verify(await issue(other)).jti;
    const foreignItem = await db.link.create({
      data: { userId: other, title: 'Exemplo', url: 'https://example.invalid/' },
    });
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
    const revoke = (ids, csrf) => request('security/sessions/revoke', { ids }, 'POST', csrf);
    assert.equal((await revoke([second], false)).status, 403);
    assert.equal((await revoke([second, foreign])).status, 404);
    assert.equal((await db.authSession.findUnique({ where: { id: second } })).revokedAt, null);
    const condition = {
      id: 'c',
      kind: 'if',
      group: 'all',
      rules: [{ field: 'descricao', op: 'contains', value: 'XXX' }],
      next: 'write',
      no: 'end',
    };
    const write = {
      id: 'write',
      kind: 'action',
      field: 'tratativa',
      mode: 'after',
      parts: [{ kind: 'variable', ref: 'cliente' }],
      next: 'select',
    };
    const select = {
      id: 'select',
      kind: 'action',
      field: 'descricao',
      mode: 'select',
      target: 'XXX',
      occurrence: 'first',
      parts: [],
      next: 'end',
    };
    const draft = {
      id: 'flow',
      name: 'Preencher rejeição NF-e',
      description: 'Preparar resposta e selecionar o código da rejeição.',
      type: 'both',
      trigger: 'shortcut',
      shortcut: p0.id,
      order: 10,
      first: 'c',
      nodes: [condition, write, select],
    };
    const body = {
      vars: [],
      flows: [{ draft }],
      bindings: {},
      version: 1,
      revision: 0,
      activate: 'flow',
    };
    assert.equal(
      (
        await request('studio', {
          ...body,
          flows: [
            {
              draft: {
                ...draft,
                nodes: [condition, { ...write, parts: [{ kind: 'hub', ref: foreignItem.id }] }, select],
              },
            },
          ],
        })
      ).status,
      400,
    );
    assert.equal(
      (
        await request('studio', {
          ...body,
          flows: [{ draft: { ...draft, nodes: [condition, write, { ...select, next: 'c' }] } }],
        })
      ).status,
      400,
    );
    const unsaved = { id: randomUUID(), name: 'Teste de rollback', description: 'XXX', digit: 2 };
    const broken = {
      ...draft,
      shortcut: unsaved.id,
      nodes: [condition, write, { ...select, next: 'c' }],
    };
    assert.equal(
      (await request('studio', { ...body, newPreset: unsaved, flows: [{ draft: broken }] })).status,
      400,
    );
    assert.equal(await db.descriptionShortcut.count({ where: { userId: id } }), 1);
    assert.equal((await request('studio', body)).status, 200);
    const invalid = await request('studio', {
      ...body,
      revision: 1,
      activate: null,
      flows: [{ draft: { ...draft, first: 'end', nodes: [] } }],
    });
    assert.equal(invalid.status, 200);
    assert.equal((await invalid.json()).flows[0].live.nodes.length, 3);
    assert.equal((await request('studio', { ...body, revision: 2 })).status, 200);
    const spans = [{ id: 'cliente', token: '{{cliente}}', from: 0, to: 11 }];
    const message = { topic: 'Exemplo', title: 'Contato', content: '{{cliente}}', spans };
    const saved = await request('messages', message, 'POST');
    assert.equal(saved.status, 201);
    const item = await saved.json();
    assert.equal(
      (await request('messages/' + item.id, { ...message, content: 'Incompatível' })).status,
      400,
    );
    const current = await (await request('studio', undefined, 'GET')).json();
    assert.equal(current.bindings[item.id].spans[0].id, 'cliente');
    assert.equal(current.hub.find((x) => x.id === item.id).text, message.content);
    assert.equal(
      (
        await request('settings/system', {
          defaultTratativaTicket: message.content,
          templates: { 'tratativa-ticket': { spans } },
        })
      ).status,
      200,
    );
    browser = await require('./qaBrowser')(firefox);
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
      [...document.querySelectorAll('button')].find((b) => b.textContent.includes('Operador')).click(),
    );
    await click('Configuracoes');
    await click('Automações e Hub');
    await p.waitForSelector('[data-node=select]');
    await p.click('[data-node=c]');
    await p.click('.dh-node-actions [title="Excluir"]');
    await p.waitForSelector('[data-node=write][data-target=true]');
    assert.equal(await p.$$eval('[data-target=true]',els=>els.length),2);
    await shot('361-reconexao');
    await p.click('[data-node=write]');
    await p.waitForSelector('[data-node=c]',{hidden:true});
    await p.click('.dh-board [title=Desfazer]');
    await p.waitForSelector('[data-node=c]');
    await p.click('[data-node=write]');
    const chooseOption=async(selector,key)=>{
      await p.click(selector)
      const option='[data-choice="'+key+'"]'
      await p.waitForSelector(option)
      await p.click(option)
      await p.waitForSelector(option,{hidden:true})
    }
    await chooseOption('.dh-config .dh-row .dh-choice','hub')
    const combo='.dh-config input[role=combobox]';
    await p.type(combo,'contato');
    await p.waitForSelector('.dh-options [role=option]');
    assert.equal(await p.$eval('.dh-options [role=option]',el=>el.innerText.trim()),'Contato');
    await shot('361-busca');
    await p.keyboard.press('ArrowDown');
    await p.keyboard.press('Enter');
    assert.equal(await p.$eval(combo,el=>el.value),'Contato');
    await p.click('.dh-config [title=Inspetor]');
    await p.click('.dh-strip [title=Inspetor]');
    assert.equal(await p.$eval(combo,el=>el.value),'Contato');
    await p.click('.dh-clear-hub');
    assert.equal(await p.$eval(combo,el=>el.value),'');
    await p.keyboard.press('Escape');
    assert.equal(await p.$eval(combo,el=>el.value),'');
    await p.click('.dh-board [title=Desfazer]');
    await p.click('.dh-board [title=Desfazer]');
    await p.click('.dh-board [title=Desfazer]');
    await p.click('[data-node=select]');
    await shot('01-studio');
    await p.click('.dh-list [role=switch]');
    await p.waitForSelector('.dh-list [aria-checked=false]');
    await p.click('.dh-list [role=switch]');
    await p.waitForSelector('.dh-list [aria-checked=true]');
    await chooseOption('.dh-board .dh-choice','0.75')
    await chooseOption('.dh-board .dh-choice','1')
    await click('Testar');
    const sampleInput='.dh-config section input';
    await p.click(sampleInput);
    await p.keyboard.press('End');
    await p.keyboard.type('QA');
    const sampleValue=await p.$eval(sampleInput,e=>e.value);
    assert.ok(sampleValue.endsWith('QA'));
    await p.click('.dh-config [title=Inspetor]');
    await p.click('.dh-strip [title=Inspetor]');
    assert.equal(await p.$eval(sampleInput,e=>e.value),sampleValue);
    await click('Simular');
    await p.waitForSelector('.sim-report');
    await p.click('.sim-report > details > summary');
    await p.waitForFunction(() => [...document.querySelectorAll('.sim-line')].some(el=>el.querySelector('b')?.textContent==='Foco' && el.textContent.includes('Descrição')));
    await resize(1366, 768);
    await p.waitForFunction(() => !document.body.innerText.includes('Configuração salva.'));
    await shot('01-notebook');
    await resize(1680, 960);
    await click('Descrições');
    await click('Novo atalho');
    await p.waitForSelector('dialog[open] [data-initial]');
    await p.type('dialog[open] [data-initial]', 'Segundo');
    await p.type('dialog[open] input[maxlength="500"]', 'Exemplo');
    await click('Automação opcional');
    await click('Editar atalho');
    await p.waitForSelector('dialog[open] [data-initial]');
    assert.equal(await p.$eval('dialog[open] [data-initial]', (e) => e.value), 'Segundo');
    await p.focus('dialog[open] input[maxlength="500"]')
    await p.keyboard.press('End')
    await p.keyboard.type(' atualizado');
    await click('Voltar ao fluxo');
    await p.waitForSelector('dialog[open]', { hidden: true });
    assert.equal(await db.descriptionShortcut.count({ where: { userId: id } }), 1);
    await click('Salvar atalho e automação');
    await p.waitForFunction(() => !document.body.innerText.includes('Atalho em rascunho'));
    const persisted = await (await request('studio', undefined, 'GET')).json();
    const secondPreset = persisted.presets.find((x) => x.description === 'Exemplo atualizado');
    assert.ok(secondPreset);
    assert.equal(persisted.flows.find((x) => x.draft.shortcut === secondPreset.id).live, null);
    await click('Segurança e infraestrutura');
    await p.waitForSelector('.security-grid');
    await p.click('[aria-label="Selecionar sessões visíveis"]');
    await p.click('[aria-label="Selecionar sessão atual"]');
    assert.equal(await p.$eval('.dh-security th input', (x) => x.indeterminate), true);
    await p.focus('.security-grid button');
    await p.waitForSelector('.security-grid [role=tooltip]');
    await p.keyboard.press('Escape');
    await p.waitForSelector('.security-grid [role=tooltip]', { hidden: true });
    await shot('02-seguranca');
    const engine = '[role="switch"][aria-label="Motor de automações"]';
    await p.evaluate(()=>[...document.querySelectorAll('summary')].find(x=>x.textContent.includes('Motor de automações')).click());
    await p.waitForSelector(engine+'[aria-checked=true]');
    await p.click(engine);
    await p.waitForSelector(engine+'[aria-checked=false]:enabled');
    await shot('381-pausa');
    await p.click(engine);
    await p.waitForSelector(engine+'[aria-checked=true]:enabled');
    const arrived = verify(await issue(id, null, 'Desconhecido / Linux')).jti;
    await click('Atualizar informações');
    await p.waitForFunction(
      () => document.querySelectorAll('.dh-security tbody input[type=checkbox]').length === 4,
    );
    assert.equal(await p.$$eval('.dh-security tbody input:checked', (items) => items.length), 2);
    assert.equal((await revoke([arrived])).status, 204);
    await click('Atendimentos');
    await p.waitForSelector('.dh-collapsed');
    const widths = () =>
      p.evaluate(() => {
        const kpi = [...document.querySelectorAll('span')].find(
          (el) => el.textContent.trim() === 'Ligações Atendidas',
        ).parentElement;
        return [
          kpi.offsetWidth,
          kpi.parentElement.offsetWidth,
          kpi.parentElement.parentElement.offsetWidth,
        ];
      });
    await p.waitForFunction(()=>[...document.querySelectorAll('span')].some(s=>s.textContent.trim()==='Ligações Atendidas'))
    const phoneWidth = await widths();
    await click('Tickets');
    await wait(200);
    assert.deepEqual(await widths(), phoneWidth);
    await click('Ligações');
    await p.click('[aria-label="Pesquisar atendimentos"]');
    await p.waitForSelector('[aria-label="Pesquisa histórica"]');
    await p.waitForFunction(()=>document.activeElement?.getAttribute('aria-label')==='Pesquisa histórica');
    assert.deepEqual(await widths(), phoneWidth);
    await p.keyboard.press('Escape');
    await p.waitForSelector('.dh-collapsed');
    await click('Novo');
    await p.waitForSelector('#attendance-client');
    await wait(700);
    const focused = () => p.evaluate(() => document.activeElement.dataset.field);
    assert.equal(await focused(), 'clientName');
    await p.keyboard.type('Mariana');
    for (const name of ['descricao', 'cnpj', 'ticket']) {
      await p.keyboard.press('Tab');
      assert.equal(await focused(), name);
    }
    await p.keyboard.down('Shift');
    await p.keyboard.press('Tab');
    await p.keyboard.up('Shift');
    assert.equal(await focused(), 'cnpj');
    await p.keyboard.press('Tab');
    for(const id of ['tratativa-textarea','anotacoes-textarea']){
      await p.keyboard.press('Tab');
      assert.equal(await p.evaluate(()=>document.activeElement.id),id);
    }
    await p.keyboard.press('Tab');
    assert.equal(await p.evaluate(()=>document.activeElement.title),'Copiar Descrição Completa');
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
    await selection();
    assert.deepEqual(await p.evaluate(() => window.copied), []);
    await p.click('.dh-bot');
    await click('Desfazer automação');
    await wait(450);
    await p.evaluate(() => {
      for (const [type,code,altKey] of [['keydown','AltLeft',true],['keydown','KeyD',true],['keyup','KeyD',true],['keyup','AltLeft',false],['keydown','Numpad1',false],['keyup','Numpad1',false]]) {
        document.activeElement.dispatchEvent(new KeyboardEvent(type,{code,altKey,bubbles:true,cancelable:true}));
      }
    });
    await selection();
    await p.keyboard.type('528');
    assert.equal(await p.$eval('#attendance-description', (el) => el.value), 'Rejeição 528 em NF-e');
    await p.waitForSelector('#tratativa-textarea .dh-variable');
    await p.focus('#tratativa-textarea');
    await p.keyboard.press('End');
    await p.keyboard.press('Backspace');
    await p.waitForSelector('#tratativa-textarea .dh-variable', { hidden: true });
    await p.keyboard.down('Control');
    await p.keyboard.press('z');
    await p.keyboard.up('Control');
    await p.waitForSelector('#tratativa-textarea .dh-variable');
    await p.focus('#anotacoes-textarea');
    await p.keyboard.type('Log {{cliente}}');
    await p.waitForSelector('[data-internal-id]');
    await p.click('button[aria-label="Hub — Tratativa Final"]');
    await p.waitForFunction(() => !document.body.innerText.includes('classificou como'));
    await shot('03-atendimento');
    await p.keyboard.press('Escape');
    await p.waitForSelector('.dh-menu:popover-open', { hidden: true });
    assert.ok(await p.$('#attendance-form'));
    await p.evaluate(() => document.documentElement.classList.add('dark'));
    await p.waitForSelector('[data-internal-id]');
    await shot('03-escuro');
    await resize(390, 844);
    await shot('03-movel');
    if (!firefox) {
      const cdp = await p.createCDPSession();
      await cdp.send('Emulation.setTouchEmulationEnabled', { enabled: true });
      await p.tap('button[aria-label="Hub — Tratativa Final"]');
      await p.waitForSelector('.dh-menu:popover-open');
      await p.keyboard.press('Escape');
      await p.waitForSelector('.dh-menu:popover-open', { hidden: true });
      await cdp.send('Emulation.setTouchEmulationEnabled', { enabled: false });
      await cdp.detach();
    }
    await resize(1440, 960);
    await p.waitForSelector('[data-internal-id]');
    await click('Finalizar');
    await p.waitForSelector('#attendance-form', { hidden: true });
    const row = await db.attendance.findFirstOrThrow({ where: { userId: id } });
    assert.equal(row.clientName, 'Mariana');
    const detail = await request('attendances/' + row.id, undefined, 'GET');
    assert.equal((await detail.json()).automationMeta, row.automationMeta);
    const search = await request(
      'attendances/search',
      { query: 'Mariana', filters: { fields: ['clientName'] } },
      'POST',
    );
    assert.equal((await search.json()).items[0].id, row.id);
    const frozen = JSON.parse(row.automationMeta).snapshot;
    assert.equal(frozen.tratativa.trim(), 'Olá, Mariana');
    assert.equal(frozen.notes, 'Log {{cliente}}');
    assert.equal(await p.evaluate(() => window.copied.at(-1)), frozen.tratativa);
    await p.reload();
    await p.waitForSelector('button .lucide-chevron-down');
    assert.equal(await p.$('dialog[open]'), null);
    await click('Atendimentos');
    await click('Novo');
    await p.waitForSelector('#attendance-client');
    await p.type('#attendance-client', 'Lia');
    await resize(1153, 894);
    await wait(700);
    const checkBar = () =>
      p.$$eval('.dh-editor-tools', (bars) =>
        bars.map((bar) => {
          const hub = bar.querySelector('.dh-trigger');
          const buttons = [...bar.querySelectorAll('button')].filter((b) => b.getClientRects().length);
          return [
            Math.max(...buttons.map((b) => b.getBoundingClientRect().top)) -
              Math.min(...buttons.map((b) => b.getBoundingClientRect().top)) <
              5,
            getComputedStyle(hub).backgroundColor,
            getComputedStyle(hub).borderWidth,
          ];
        }),
      );
    const expected = [true, 'rgba(0, 0, 0, 0)', '0px'];
    await p.mouse.move(1, 1);
    await shot('361-tools');
    assert.deepEqual(await checkBar(), [expected, expected]);
    await p.evaluate(() => document.documentElement.classList.add('dark'));
    assert.deepEqual(await checkBar(), [expected, expected]);
    await shot('361-tools-dark');
    await p.waitForSelector('[data-internal-id]');
    await p.reload();
    await p.waitForSelector('[data-attendance-open=restore][data-workspace-phase=open]')
    assert.equal(await p.$eval('#attendance-client',el=>el.value),'Lia')
    await p.click('.ws-tab[data-active=true] button[aria-label^="Fechar aba"]')
    await p.waitForSelector('#attendance-form',{hidden:true})
    await p.waitForSelector('button .lucide-chevron-down');
    assert.equal(await p.$('dialog[open]'), null);
    await click('Atendimentos');
    await click('Novo');
    await p.waitForSelector('#attendance-client');
    await p.type('#attendance-client', 'Rita');
    // A fresh browser session has drafts but no workspace manifest.
    const forgetWorkspace=()=>p.evaluate(()=>Object.keys(sessionStorage).filter(k=>k.startsWith('dh:workspace:')).forEach(k=>sessionStorage.removeItem(k)))
    await forgetWorkspace()
    await p.reload();
    await click('Recuperar depois');
    await p.waitForSelector('dialog[open]', { hidden: true });
    await shot('361-bar');
    await p.click('[aria-label="Ocultar recuperação"]');
    await p.click('button .lucide-bell');
    const recoveryAction = await p.waitForFunction(() =>
      [...document.querySelectorAll('button')].find(el =>
        el.innerText.trim() === 'Recuperar atendimentos (1)' && !el.closest('[inert]') && el.getClientRects().length));
    await recoveryAction.asElement().focus();
    await p.keyboard.press('Enter');
    await p.waitForSelector('dialog[open]', { visible: true });
    await click('Recuperar depois');
    await p.waitForSelector('dialog[open]', { hidden: true });
    await click('Atendimentos');
    await click('Novo');
    await p.waitForSelector('#attendance-client');
    await p.type('#attendance-client', 'Alice');
    await forgetWorkspace()
    await p.reload();
    await p.waitForSelector('dialog[open]');
    await p.waitForFunction(
      () =>
        document.querySelector('dialog').innerText.includes('Rita') &&
        document.querySelector('dialog').innerText.includes('Alice'),
    );
    await p.evaluate(() =>
      [...document.querySelectorAll('dialog button')]
        .find((el) => el.innerText.includes('Rita'))
        .click(),
    );
    await click('Recuperar atendimento');
    await p.waitForSelector('#attendance-client');
    assert.equal(await p.$eval('#attendance-client', (el) => el.value), 'Rita');
    await p.waitForFunction(()=>document.body.innerText.includes('Rascunho recuperado'));
    await p.waitForSelector('[data-internal-id]');
    assert.equal(await db.attendance.count({ where: { userId: id, clientName: 'Rita' } }), 1);
    assert.equal(
      await p.evaluate(
        () =>
          Object.keys(localStorage).filter((k) => k.startsWith('deskhub:attendance-draft:v3:')).length,
      ),
      1,
    );
    const exitCard = async () => {
      // Wait until the modal stops scaling before targeting its close button.
      await p.$eval('[data-attendance-open]', async el => {
        await Promise.allSettled(el.firstElementChild.getAnimations().map(a=>a.finished));
      });
      await p.click('[data-attendance-open] button .lucide-x');
      await p.waitForSelector('#attendance-form', { hidden: true });
    };
    await exitCard();
    await p.waitForFunction(() => document.querySelectorAll('h4 .lucide-phone-call').length === 3);
    const openDaily = async (n) => {
      await p.evaluate(
        (number) =>
          [...document.querySelectorAll('h4')]
            .find((h) => h.textContent.trim() === 'Nº ' + number)
            .click(),
        n,
      );
      await p.waitForSelector('#attendance-description');
    };
    await openDaily(1);
    assert.ok(await p.$eval('#attendance-description', (el) => el.readOnly));
    await exitCard();
    await openDaily(2);
    await p.evaluate(() => {
      const original=window.fetch;
      window.fetch=async (url,options) => {
        if (options?.method==='PUT' && String(url).includes('/attendances/')) {
          window.fetch=original;
          return new Response('{}',{status:503});
        }
        return original(url,options);
      };
    });
    await p.type('#attendance-description', 'Teste local');
    await p.waitForSelector('.ws-save [role=alert]');
    await p.click('.ws-save-trigger');
    await click('Tentar novamente');
    await p.waitForFunction(()=>document.querySelector('.ws-save [role=status]')?.innerText.includes('Salvo'));
    assert.ok(await p.$('#attendance-description'));
    await exitCard();
    const lia = await db.attendance.findFirstOrThrow({ where: { userId: id, clientName: 'Lia' } });
    assert.equal(lia.descricao, 'Teste local');
    await openDaily(2);
    await p.type('#attendance-description', ' adicional');
    await db.attendance.update({ where: { id: lia.id }, data: { descricao: 'Outro dispositivo' } });
    await p.waitForSelector('.ws-save [role=alert]');
    await p.click('.ws-save-trigger');
    await click('Resolver conflito');
    await p.waitForSelector('dialog[open]');
    await p.waitForFunction(() =>
      document.querySelector('dialog').innerText.includes('Outro dispositivo'),
    );
    assert.equal(
      (await db.attendance.findUnique({ where: { id: lia.id } })).descricao,
      'Outro dispositivo',
    );
    await click('Recuperar depois');
    await p.waitForSelector('dialog[open]', { hidden: true });
    assert.equal((await revoke([second, second, verify(token).jti])).status, 204);
    assert.equal(
      (await db.authSession.findMany({ where: { userId: id, revokedAt: null } }))
        .map((s) => s.id)
        .join(),
      third,
    );
    assert.deepEqual(errors, []);
  });
