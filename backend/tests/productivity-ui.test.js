const test = require('node:test');
const assert = require('node:assert/strict');
const { randomUUID } = require('node:crypto');
const express = require('express');
const url = new URL(process.env.DATABASE_URL);
assert.equal(url.hostname, '127.0.0.1');
assert.equal(url.pathname, '/deskhub_test');
process.env.JWT_SECRET = randomUUID();
process.env.REFRESH_SECRET = randomUUID();
const db = require('../src/lib/prisma');
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

for (const firefox of [false, true])
  test(
    'Produtividade · ' + (firefox ? 'Firefox' : 'Chromium'),
    { skip: firefox && !process.env.FIREFOX_BIN },
    async (t) => {
      const id = randomUUID();
      const app = express().use(express.json()).use(express.static('../frontend/dist'));
      let offline = true;
      app.get('/api/settings/description-shortcuts', (_, res, next) => {
        if (!offline) return next();
        offline = false;
        res.status(503).json({ error: 'Atalhos temporariamente indisponíveis.' });
      });
      let finalized = 0;
      let autoCategories = 0;
      let rejectOnce = true;
      app.post('/api/ai/categorize', (_, res) => {
        autoCategories++;
        res.json({ category: 'Outros' });
      });
      app.post('/api/cnpj/lookup', (_, res) => res.sendStatus(503));
      app.put('/api/attendances/:id/finalize', (_, res, next) => {
        if (rejectOnce) {
          rejectOnce = false;
          return res.sendStatus(503);
        }
        finalized++;
        next();
      });
      app.use('/api', require('../src/routers/routes'));
      const server = app.listen(0, '127.0.0.1');
      await require('events').once(server, 'listening');
      const origin = 'http://127.0.0.1:' + server.address().port;
      let browser;
      t.after(async () => {
        await browser?.close();
        server.close();
        await db.attendance.deleteMany({ where: { userId: id } });
        await db.user.deleteMany({ where: { id } });
        await db.$disconnect();
      });
      await db.user.create({
        data: { id, name: 'Operador Teste', email: id + '@example.invalid', password: '!' },
      });
      await db.descriptionShortcut.createMany({
        data: [
          ['none', 2, 'Reforma tributária', 'configuração de IBS e CBS'],
          ['none', 3, 'Natureza de operação', 'cadastro da natureza de operação'],
          ['shift', 1, 'Importação de XML', 'importação de notas de entrada'],
          ['ctrl_shift', 1, 'Certificado digital', 'renovação do certificado digital'],
        ].map(([modifier, digit, name, description]) => ({
          userId: id,
          modifier,
          digit,
          name,
          description,
        })),
      });
      browser = await require('puppeteer').launch(
        firefox
          ? { browser: 'firefox', executablePath: process.env.FIREFOX_BIN }
          : {
              executablePath: process.env.CHROME_BIN || '/usr/bin/chromium',
              args: process.env.CHROME_TEST_ARGS?.split(' ') ?? [],
            },
      );
      const p = await browser.newPage();
      p.setDefaultTimeout(15000);
      const errors = [];
      p.on('pageerror', (e) => errors.push(e.message));
      const resize = (w, h) => require('./viewport')(p, w, h);
      await resize(1440, 960);
      await require('./browserSession').signIn(p,origin,await require('../src/lib/sessions').issue(id));
      await p.goto(origin,{ waitUntil: 'domcontentloaded' });
      await p.evaluate(() => {
        window.copied = [];
        Object.defineProperty(navigator, 'clipboard', {
          configurable: true,
          value: { writeText: async (s) => window.copied.push(s) },
        });
      });
      async function click(text, last = false) {
        const button = await p.waitForFunction(
          (s, last) =>
            [...document.querySelectorAll('button')]
              .filter((b) => !b.disabled && b.innerText.trim() === s)
              .at(last ? -1 : 0),
          {},
          text,
          last,
        );
        await button.evaluate((el) => el.click());
      }
      async function shots(name, selector) {
        if (!process.env.SHOTS351 || firefox) return;
        for (const dark of [false, true]) {
          await p.evaluate((v) => document.documentElement.classList.toggle('dark', v), dark);
          await wait(350);
          const path = process.env.SHOTS351 + '/' + name + (dark ? '-escuro' : '-claro') + '.png';
          if (selector) await (await p.$(selector)).screenshot({ path });
          else await p.screenshot({ path });
        }
      }
      await p.waitForSelector('button .lucide-chevron-down');
      await p.evaluate(() =>
        [...document.querySelectorAll('button')].find((b) => b.textContent.includes('Operador')).click(),
      );
      await click('Configuracoes');
      await p.waitForSelector('button .lucide-target');
      await click('Atendimentos', true);
      await p.waitForSelector('.ds-settings [role=alert]');
      // Await the actual retry after the synthetic 503. Coordinate clicks
      // during the settings entrance could hit a moving element in Firefox.
      const retry = p.waitForResponse(r =>
        r.url().endsWith('/api/settings/description-shortcuts') && r.request().method()==='GET');
      await p.focus('.ds-settings [role=alert] button');
      await p.keyboard.press('Enter');
      assert.equal((await retry).status(),200);
      await p.waitForSelector('.ds-settings [role=alert]',{hidden:true});
      await click('Novo atalho');
      await p.waitForSelector('dialog[open] input');
      await p.type('dialog input[maxlength="80"]', 'Emissão de NF-e');
      await p.type('dialog input[maxlength="500"]', 'emissão de NF-e');
      await shots('cadastro');
      await click('Salvar atalho');
      await p.waitForSelector('[aria-label="Editar Emissão de NF-e"]');
      await p.click('[aria-label="Editar Emissão de NF-e"]');
      await p.waitForSelector('dialog[open] input[type=checkbox]');
      await p.click('dialog input[type=checkbox]');
      await click('Salvar atalho');
      await p.waitForSelector('.ds-settings [aria-checked=false]');
      await shots('alternancia', '.ds-settings');
      await p.evaluate(() => {
        const request = window.fetch;
        window.fetch = async (...args) => {
          if (args[1]?.method === 'PUT') {
            window.fetch = request;
            return new Response('{}', { status: 503 });
          }
          return request(...args);
        };
      });
      await p.click('.ds-settings [aria-checked=false]');
      await p.waitForSelector('.ds-settings [role=alert]');
      assert.equal((await p.$$('.ds-settings [aria-checked=false]')).length, 1);
      await p.click('.ds-settings [aria-checked=false]');
      await p.waitForSelector('.ds-settings [aria-checked=true]:enabled');
      await shots('configuracoes', '.ds-settings');
      await db.descriptionShortcut.createMany({
        data: [
          {
            userId: id,
            name: 'Inativo',
            description: 'Indisponível',
            modifier: 'shift',
            digit: 3,
            active: false,
          },
          {
            userId: id,
            name: 'Somente tickets',
            description: 'Indisponível',
            modifier: 'ctrl_shift',
            digit: 4,
            type: 'ticket',
          },
        ],
      });
      await click('Atendimentos');
      await p.waitForSelector('.dh-collapsed');
      const copyDescription = (code = 'KeyB') => keys(
        ['AltLeft', { altKey: true, ctrlKey: true }],
        [code, { altKey: true, ctrlKey: true }],
        [code, { altKey: true, ctrlKey: true, repeat: true }],
        [code, { altKey: true, ctrlKey: true }, 'keyup'],
        ['AltLeft', {}, 'keyup'],
      );
      await copyDescription();
      assert.equal(await p.evaluate(() => window.copied.length), 0);
      await click('Novo');
      const field = '#attendance-description';
      const trigger = '[title="Atalhos de descrição"]';
      const value = () => p.$eval(field, (el) => el.value);
      await p.waitForSelector(field);
      await p.waitForFunction(() =>
        !document.getAnimations().some(animation => animation.animationName === 'attendance-expand'),
      );
      await p.click('button[title^="Categoria:"]');
      await p.evaluate(() =>
        [...document.querySelectorAll('button')]
          .find((b) => b.lastChild?.textContent.trim() === 'Fiscal')
          .click(),
      );
      await p.waitForSelector('[title="Categoria: Fiscal"]');
      await p.click('[aria-label="Atalhos de teclado"]');
      await p.waitForSelector('.ds-help');
      const helpCard = '.ds-help section:nth-child(2) article:last-child';
      assert.deepEqual(await p.$$eval(helpCard + ' kbd', keys => keys.map(k => k.textContent)),
        ['Ctrl', 'Alt', 'B', 'Ctrl', 'Alt', 'D']);
      assert.equal(await p.$eval(helpCard + ' p', el => el.textContent), 'Copiar descrição formatada com ticket.');
      await copyDescription();
      assert.equal(await p.evaluate(() => window.copied.length), 0);
      await shots('ajuda');
      await p.keyboard.down('Control');
      await p.keyboard.down('Shift');
      await p.keyboard.press('Enter');
      await p.keyboard.up('Shift');
      await p.keyboard.up('Control');
      assert.equal(finalized, 0);
      assert.equal((await p.$$('.ds-help')).length, 1);
      await p.keyboard.press('Escape');
      await p.waitForSelector('.ds-help', { hidden: true });
      for (const selector of ['dialog .dh-close', 'dialog .dh-primary']) {
        await p.click('[aria-label="Atalhos de teclado"]');
        await p.waitForSelector('.ds-help');
        await p.click(selector);
        await p.waitForSelector('.ds-help', { hidden: true });
        assert.equal(
          await p.evaluate(() => document.activeElement.getAttribute('aria-label')),
          'Atalhos de teclado',
        );
      }
      await p.click(trigger);
      await p.waitForSelector('#ds-menu [role=option]');
      const layout = () =>
        p.$$eval('#ds-menu [role=group]', (columns) =>
          columns.map((c) => ({
            digits: [...c.querySelectorAll('kbd')]
              .map((k) => k.textContent.replace(/^Num /, ''))
              .join(''),
            enabled: c.querySelectorAll('[role=option]:enabled').length,
            x: c.offsetLeft,
            y: c.offsetTop,
          })),
        );
      const desktop = await layout();
      assert.deepEqual(
        desktop.map((c) => c.digits),
        Array(3).fill('1234567890'),
      );
      assert.deepEqual(
        desktop.map((c) => c.enabled),
        [3, 1, 1],
      );
      assert.equal(new Set(desktop.map((c) => c.y)).size, 1);
      assert.equal(new Set(desktop.map((c) => c.x)).size, 3);
      assert.equal(await p.$$eval('#ds-menu [role=option]:disabled', (options) => options.length), 25);
      await shots('seletor');
      await p.keyboard.down('Shift');
      await p.waitForSelector('#ds-menu[data-group=shift]');
      await p.keyboard.down('Control');
      await p.waitForSelector('#ds-menu[data-group=ctrl_shift]');
      assert.deepEqual(await layout(), desktop);
      await p.waitForSelector('.ds-column[data-group=ctrl_shift][data-active=true]');
      await p.keyboard.up('Control');
      await p.keyboard.up('Shift');
      await p.waitForSelector('#ds-menu[data-group=none]');
      await resize(390, 844);
      await p.waitForFunction(
        () =>
          document.querySelectorAll('.ds-column')[1].offsetTop >
          document.querySelector('.ds-column').offsetTop,
      );
      assert.equal((await layout()).length, 3);
      assert.ok(
        await p.$eval(
          '.ds-columns',
          (el) => el.scrollWidth <= el.clientWidth && el.scrollHeight > el.clientHeight,
        ),
      );
      await shots('seletor-movel');
      await resize(1440, 960);
      await p.waitForFunction(
        () =>
          document.querySelectorAll('.ds-column')[1].offsetTop ===
          document.querySelector('.ds-column').offsetTop,
      );
      await p.click('.ds-column[data-group=shift] [role=option]:enabled');
      assert.equal(await value(), 'importação de notas de entrada');
      await p.click(trigger);
      await p.click('.ds-column[data-group=ctrl_shift] [role=option]:enabled');
      assert.equal(await value(), 'renovação do certificado digital');
      await p.click(trigger);
      await p.keyboard.press('Escape');
      await p.waitForSelector('#ds-menu', { hidden: true });
      await p.click(trigger);
      await p.keyboard.press('ArrowDown');
      await p.keyboard.press('Enter');
      assert.equal(await value(), 'configuração de IBS e CBS');
      await p.click(trigger);
      await p.click('#ds-menu [role=option]');
      assert.equal(await value(), 'emissão de NF-e');
      await click('Desfazer');
      assert.equal(await value(), 'configuração de IBS e CBS');
      // Dispatch codes explicitly: these are DOM tests, not hardware/OS tests.
      async function keys(...events) {
        await p.evaluate((events) => {
          for (const [code, opts = {}, type = 'keydown'] of events)
            document.activeElement.dispatchEvent(
              new KeyboardEvent(type, { code, bubbles: true, cancelable: true, ...opts }),
            );
        }, events);
      }
      const alt = ['AltLeft', { altKey: true }],
        release = ['AltLeft', {}, 'keyup'];
      await keys(alt, ['KeyD', { altKey: true }], ['Numpad9', { altKey: true }], release);
      assert.equal(await value(), 'configuração de IBS e CBS');
      await keys(alt, ['KeyG', { ctrlKey: true, altKey: true }], release);
      assert.equal(await p.evaluate(() => window.copied.length), 0);
      async function checkDescriptionCopy(expected, focused = field) {
        const before = await p.evaluate(() => window.copied.length);
        const feedback = p.waitForFunction(() => document.body.innerText.includes('Copiado com sucesso!'));
        await p.click('[title="Copiar Descrição Completa"]');
        await feedback;
        await p.$eval(focused, el => {
          el.focus();
          el.setSelectionRange(1, 4, 'backward');
        });
        const snapshot = () => p.evaluate(() => {
          const el = document.activeElement;
          return [el.id, el.placeholder, el.selectionStart, el.selectionEnd, el.selectionDirection,
            document.querySelector('#attendance-description').value,
            document.querySelector('input[placeholder="#5412345"]').value];
        });
        const original = await snapshot();
        for (const code of ['KeyB', 'KeyD']) {
          await copyDescription(code);
          assert.deepEqual(await snapshot(), original);
        }
        assert.deepEqual(await p.evaluate(n => window.copied.slice(n), before), [expected, expected, expected]);
      }
      await checkDescriptionCopy('Auxílio referente configuração de IBS e CBS');
      await p.keyboard.press('F2');
      assert.equal(await p.evaluate(s=>document.activeElement.matches(s),field),true);
      await p.keyboard.press('Escape');
      await keys(['Numpad1']);
      assert.equal(await value(),'configuração de IBS e CBS');
      await p.keyboard.press('F2');
      await p.focus('#attendance-client');
      await p.focus(field);
      await keys(['Numpad1']);
      assert.equal(await value(),'configuração de IBS e CBS');
      for (const [shiftKey, ctrlKey, expected] of [
        [false, false, 'emissão de NF-e'],
        [true, false, 'importação de notas de entrada'],
        [true, true, 'renovação do certificado digital'],
        [false, false, 'emissão de NF-e'],
      ]) {
        await keys(
          alt,
          ['KeyD', { altKey: true }],
          ['KeyD', { altKey: true }, 'keyup'],
          release,
          ['Numpad1', { shiftKey, ctrlKey }],
        );
        assert.equal(await value(), expected);
      }
      // Change fields in the same turn as a shortcut, before its next paint.
      await p.evaluate(async () => {
        const description = document.querySelector('#attendance-description');
        for (const code of ['F2', 'Numpad1']) {
          description.dispatchEvent(new KeyboardEvent('keydown', {
            code, key: code === 'F2' ? 'F2' : '1', bubbles: true, cancelable: true,
            ctrlKey: code === 'Numpad1', shiftKey: code === 'Numpad1',
          }));
        }
        document.querySelector('input[placeholder="#5412345"]').focus();
        await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
      });
      assert.equal(await value(), 'renovação do certificado digital');
      assert.equal(await p.evaluate(() => document.activeElement.dataset.field), 'ticket');
      await p.focus(field);
      await p.keyboard.press('End');
      await p.keyboard.type(' A');
      assert.equal(await value(), 'renovação do certificado digital A');
      assert.equal(
        await p.evaluate(() =>
          [...document.querySelectorAll('#attendance-form button')].some(
            (b) => b.innerText === 'Desfazer',
          ),
        ),
        false,
      );
      await p.type('input[placeholder="#5412345"]', '00123');
      const formatted = 'Auxílio referente renovação do certificado digital A | referente ticket #00123';
      await checkDescriptionCopy(formatted, 'input[placeholder="#5412345"]');
      // Aguarde o autosave da edição anterior antes de observar o atalho isolado.
      await p.waitForFunction(user => !localStorage.getItem(Object.keys(localStorage).find(key=>key.startsWith('deskhub:attendance-draft:v3:' + user+':'))), {}, id);
      const writes = [];
      const track = req => {
        if (req.url().includes('/api/attendances') && ['PUT', 'POST', 'PATCH'].includes(req.method()))
          writes.push(req.method());
      };
      p.on('request', track);
      await copyDescription();
      await wait(1700);
      p.off('request', track);
      assert.deepEqual(writes, []);
      assert.equal(finalized, 0);
      await p.focus('#anotacoes-textarea');
      await p.keyboard.type('Manual');
      async function ctrl(key) {
        await p.keyboard.down('Control');
        await p.keyboard.press(key);
        await p.keyboard.up('Control');
      }
      await ctrl('a');
      await ctrl('k');
      await p.waitForSelector('.dh-hyperlink[open]');
      assert.equal(await p.$eval('.dh-hyperlink .save', (b) => b.disabled), true);
      await p.keyboard.press('Escape');
      await p.waitForSelector('.dh-hyperlink', { hidden: true });
      await ctrl('k');
      await p.waitForSelector('.dh-hyperlink[open]');
      assert.equal(await p.$eval('.dh-hyperlink input', (el) => el.value), 'Manual');
      await p.focus('.dh-hyperlink input[inputmode=url]');
      await p.keyboard.type('https://example.invalid/(manual)');
      await shots('hiperlink');
      const finish = ['Enter', { key: 'Enter', ctrlKey: true, shiftKey: true }];
      await keys(finish);
      assert.equal(finalized, 0);
      assert.ok(await p.$('.dh-hyperlink[open]'));
      await resize(640, 620);
      await wait(150);
      assert.ok(
        await p.$eval('.dh-hyperlink', (el) => {
          const b = el.getBoundingClientRect();
          return b.left >= 0 && b.top >= 0 && b.right <= innerWidth && b.bottom <= innerHeight;
        }),
      );
      await p.keyboard.press('Enter');
      await p.waitForSelector('.dh-hyperlink', { hidden: true });
      await p.type('[aria-label=CNPJ]', '12ABC34501DE35');
      const copy = (code) => keys(alt, [code, { altKey: true, ctrlKey: true }], release);
      for (const code of ['KeyV', 'KeyF', 'KeyG', 'KeyC']) await copy(code);
      const copied = await p.evaluate(() => window.copied);
      assert.deepEqual(copied.slice(-4, -1), [
        '[Manual](https://example.invalid/(manual))',
        '12.ABC.345/01DE-35',
        '#00123',
      ]);
      await keys(finish);
      const alert = '.ws-save-status[role="alert"] .ws-save-trigger';
      await p.waitForSelector(alert);
      await p.focus(alert);
      await p.waitForFunction(() => document.querySelector('#save-message')?.innerText.includes('Falha ao salvar atendimento'));
      await p.keyboard.press('Escape');
      await p.focus('#attendance-description');
      assert.ok(await p.$('#attendance-form'));
      const draft = await p.evaluate(
        (user) => JSON.parse(localStorage.getItem(Object.keys(localStorage).find(key=>key.startsWith('deskhub:attendance-draft:v3:' + user+':')))),
        id,
      );
      assert.equal(draft.form.descricao, await value());
      assert.equal(finalized, 0);
      assert.equal(await p.$('[data-attendance-open][data-closing=true]'), null);
      await p.evaluate(() => {
        window.exitCount = 0;
        document.addEventListener('animationstart', e => {
          if (e.animationName === 'attendance-collapse') window.exitCount++;
        });
      });
      await keys(finish, finish);
      await p.waitForSelector('#attendance-form', { hidden: true });
      assert.equal(await p.evaluate(() => window.exitCount), 1);
      assert.equal(finalized, 1);
      const rows = await db.attendance.findMany({ where: { userId: id } });
      assert.equal(rows.length, 1);
      assert.equal(rows[0].status, 'finalized');
      assert.equal(rows[0].category, 'Fiscal');
      assert.equal(autoCategories, 0);
      assert.equal(rows[0].descricao, 'renovação do certificado digital A');
      assert.equal(rows[0].tratativa, copied.at(-1));
      assert.equal(await p.evaluate(() => window.copied.at(-1)), rows[0].tratativa);
      await resize(1440, 960);
      const card = '[aria-label="Excluir atendimento de ID interno ' + rows[0].number + '"]';
      await p.waitForSelector(card);
      await p.$eval(card, (b) => b.parentElement.parentElement.click());
      await p.waitForSelector('#attendance-description[readonly]');
      await p.waitForFunction(() => !document.getAnimations().some(a => a.animationName === 'attendance-expand'));
      await checkDescriptionCopy(formatted);
      await copy('KeyV');
      await keys(finish);
      assert.equal(await p.evaluate(() => window.copied.at(-1)), rows[0].notes);
      assert.equal(finalized, 1);
      assert.equal(await p.$(trigger), null);
      assert.deepEqual(errors, []);
    },
  );
