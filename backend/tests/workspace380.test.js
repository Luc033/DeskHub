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
  test('Workspace · ' + (firefox ? 'Firefox' : 'Chromium'), async (t) => {
    const id = randomUUID(),
      other = randomUUID();
    const app = express().use(express.json()).use(express.static('../frontend/dist'));
    let intercept;
    app.get('/api/studio', (req, res, next) => {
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
      await db.attendance.deleteMany({ where: { userId: { in: [id, other] } } });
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
    const token = await issue(id, null, 'Firefox / Linux');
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

    p.on('pageerror', (e) => console.log(e.message));
    async function checkBar(count) {
      const layout = await p.evaluate(() => {
        const bar = document.querySelector('.ws-bar');
        const tabs = bar.querySelector('.ws-tabs');
        const buttons = [...bar.querySelectorAll('.ws-primary > button, .ws-save, .ws-minimize')];
        const box = bar.getBoundingClientRect();
        const edge =
          box.right -
          parseFloat(getComputedStyle(bar).paddingRight) -
          parseFloat(getComputedStyle(bar).borderRightWidth);
        const original = tabs.scrollLeft;
        const positions = [0, tabs.scrollWidth].map((left) => {
          tabs.scrollLeft = left;
          const rects = [tabs, ...buttons].map((el) => el.getBoundingClientRect());
          const last = rects.at(-1);
          return {
            distance: Math.abs(edge - last.right),
            top: last.top - box.top,
            separate: rects.every(
              (r, i) =>
                r.width > 0 &&
                r.top >= box.top - 1 &&
                r.bottom <= box.bottom + 1 &&
                (!i || r.left >= rects[i - 1].right - 1),
            ),
            centered: rects
              .slice(1)
              .every((r) => Math.abs(r.top + r.bottom - last.top - last.bottom) < 2),
          };
        });
        tabs.scrollLeft = original;
        return {
          positions,
          count: tabs.querySelectorAll('[role=tab]').length,
          controls: buttons.length,
          overflow: tabs.scrollWidth > tabs.clientWidth,
          tooltip: buttons.at(-1).title,
          width: innerWidth,
        };
      });
      assert.equal(layout.count, count);
      assert.equal(layout.controls, 4);
      assert.equal(layout.tooltip, 'Minimizar');
      if (count >= 10) assert.ok(layout.overflow);
      assert.deepEqual(layout.positions[0], layout.positions[1]);
      for (const item of layout.positions)
        assert.ok(item.distance <= 1 && item.separate && item.centered, JSON.stringify(layout));
      return layout.positions[0].top;
    }
    await click('Atendimentos');
    await click('Novo');
    const client = '#attendance-client';
    const name = () => p.evaluate(() => document.querySelector('#attendance-client')?.value);
    const select = async (i) => {
      await p.evaluate((i) => document.querySelectorAll('.ws-tab [role=tab]')[i].click(), i);
      await wait(100);
    };
    const add = async (type, n) => {
      await p.click('.ws-new');
      await p.waitForSelector('.ws-menu');
      await p.evaluate(
        (type) =>
          [...document.querySelectorAll('.ws-menu button')]
            .find((b) => b.innerText.trim() === type)
            .click(),
        type,
      );
      await p.waitForFunction((n) => document.querySelectorAll('.ws-tab').length === n, {}, n);
    };
    await p.waitForSelector(client);
    await wait(750);
    const activeTitle = () =>
      p.$eval('.ws-tab [aria-selected=true] .truncate', (el) => el.textContent);
    const settled = () => p.waitForSelector('[data-workspace-phase="open"]');
    // Observe short-lived phases before dispatch. Firefox can finish the
    // animation before the next automation protocol round trip.
    const observePhase = phase => p.evaluate(expected => {
      window.observedPhase = false;
      const observer = new MutationObserver(records => {
        if (records.some(r=>r.oldValue===expected) ||
            document.querySelector('[data-workspace-phase="'+expected+'"]')) {
          window.observedPhase = true;
          observer.disconnect();
        }
      });
      observer.observe(document.body,{subtree:true,childList:true,attributeOldValue:true,attributeFilter:['data-workspace-phase']});
    },phase);
    const minimize = async () => {
      await observePhase('minimizing');
      await p.evaluate(() => {
        const b = document.querySelector('.ws-minimize');
        b.click();
        b.click();
      });
      await p.waitForFunction(()=>window.observedPhase);
      await p.waitForSelector('.ws-dock');
      assert.equal(await p.$('[data-attendance-open]'), null);
    };
    const restore = async () => {
      await observePhase('opening');
      await p.click('.ws-dock');
      await p.waitForFunction(()=>window.observedPhase);
      await settled();
    };
    const initialTop = await checkBar(1);
    assert.equal(await activeTitle(), 'Nova ligação');
    assert.equal(
      await p.evaluate(() =>
        [...document.querySelectorAll('[data-attendance-open] button')].some(
          (b) => b.innerText.trim() === 'Fechar',
        ),
      ),
      false,
    );
    await p.evaluate(() => {
      window.transitions = [];
      document.addEventListener('animationstart', (e) => {
        if (e.animationName.startsWith('attendance-')) window.transitions.push(e.animationName);
      });
    });
    await minimize();
    await restore();
    await p.waitForFunction(() =>
      document.querySelector('.ws-tab [aria-selected=true]').innerText.includes('Atendimento #1'),
    );
    assert.equal(await activeTitle(), 'Atendimento #1');
    assert.ok(
      await p.evaluate(
        () =>
          window.transitions.includes('attendance-collapse') &&
          window.transitions.includes('attendance-expand') &&
          window.transitions.includes('attendance-fade-out'),
      ),
    );
    await p.focus(client);
    await shot('uma-aba');
    const motion = async (reduced) => {
      const value = reduced ? 'reduce' : 'no-preference';
      if (firefox && p.emulateMedia) await p.emulateMedia({ reducedMotion: value });
      else await p.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value }]);
    };
    if (!firefox || p.emulateMedia) {
      await motion(true);
      await p.evaluate(() => {
        window.transitions = [];
        document.querySelector('.ws-minimize').click();
      });
      await p.waitForSelector('.ws-dock');
      await p.click('.ws-dock');
      await settled();
      assert.deepEqual(await p.evaluate(() => window.transitions), []);
      await motion(false);
      await p.focus(client);
    }
    await p.keyboard.type('Jorge');
    await p.click('#attendance-description');
    await p.keyboard.type('NF-e');
    await p.evaluate(() =>
      document.querySelector('#attendance-description').setSelectionRange(1, 3),
    );
    await add('Nova ligação', 2);
    await wait(420);
    await checkBar(2);
    await p.keyboard.type('Mariana');
    await add('Novo ticket', 3);
    await wait(420);
    await p.keyboard.type('Carlos');
    await wait(2200);
    await shot('workspace');
    const clearName = () =>
      p.$eval('#attendance-client', (el) => {
        el.focus();
        el.select();
      });
    await clearName();
    await p.keyboard.press('Backspace');
    assert.equal(await activeTitle(), 'Atendimento #1');
    await p.keyboard.type('Carlos');
    await select(1);
    await clearName();
    await p.keyboard.press('Backspace');
    assert.equal(await activeTitle(), 'Atendimento #2');
    await p.keyboard.type('Mariana');
    await select(2);
    async function anchored(trigger, menu = '.ws-menu') {
      await p.waitForFunction(
        ([a, b]) => {
          const button = document.querySelector(a),
            popup = document.querySelector(b);
          if (!button || !popup || !popup.matches(':popover-open')) return false;
          const r = button.getBoundingClientRect(),
            m = popup.getBoundingClientRect();
          return (
            Math.abs(m.top - r.bottom - 7) < 2 &&
            m.left <= r.right &&
            m.right >= r.left &&
            m.left >= 0 &&
            m.right <= innerWidth &&
            m.bottom <= innerHeight
          );
        },
        {},
        [trigger, menu],
      );
    }
    const list = '[aria-label="Todas as abas"]';
    await p.click(list);
    await anchored(list);
    await shot('seletor');
    await p.click('[aria-label="Opções da aba"]');
    await anchored('[aria-label="Opções da aba"]', '.ws-menu .ws-menu');
    await shot('opcoes');
    await p.keyboard.press('Escape');
    await p.waitForSelector('.ws-menu .ws-menu', { hidden: true });
    await resize(900, 760);
    await anchored(list);
    await p.keyboard.press('Escape');
    await p.waitForSelector('.ws-menu', { hidden: true });
    await resize(1680, 960);
    const manual = 'button[aria-label="Automações"]';
    await p.click(manual);
    await anchored(manual, '.dh-menu:popover-open');
    await shot('automacoes');
    await p.keyboard.press('Escape');
    await p.click('.ws-new');
    await anchored('.ws-new');
    await p.click(client);
    await p.waitForSelector('.ws-menu', { hidden: true });
    await select(0);
    assert.equal(await name(), 'Jorge');
    assert.deepEqual(
      await p.evaluate(() => {
        const e = document.querySelector('#attendance-description');
        return [e.selectionStart, e.selectionEnd];
      }),
      [1, 3],
    );
    await p.focus('#anotacoes-textarea');
    await p.keyboard.type('xyz');
    await select(1);
    await select(0);
    const notes = () =>
      p.evaluate(() => document.querySelector('#anotacoes-textarea').innerText.trim());
    assert.equal(await notes(), 'xyz');
    await p.focus('#anotacoes-textarea');
    await p.keyboard.down('Control');
    await p.keyboard.press('z');
    await p.keyboard.up('Control');
    assert.notEqual(await notes(), 'xyz');
    await p.keyboard.down('Control');
    await p.keyboard.down('Shift');
    await p.keyboard.press('z');
    await p.keyboard.up('Shift');
    await p.keyboard.up('Control');
    assert.equal(await notes(), 'xyz');
    await p.evaluate(() =>
      document
        .querySelectorAll('.ws-tab')[1]
        .dispatchEvent(
          new MouseEvent('contextmenu', { bubbles: true, button: 2, clientX: 540, clientY: 64 }),
        ),
    );
    await p.waitForFunction(() => {
      const rect = document.querySelector('.ws-menu')?.getBoundingClientRect();
      return rect && Math.abs(rect.left - 540) < 2 && Math.abs(rect.top - 71) < 2;
    });
    await shot('menu');
    await click('Fixar aba');
    assert.ok(
      await p.evaluate(() => document.querySelector('.ws-tab').innerText.includes('Mariana')),
    );
    await p.evaluate(() => document.documentElement.classList.add('dark'));
    await checkBar(3);
    await shot('escuro');
    await p.evaluate(() => document.documentElement.classList.remove('dark'));
    await wait(1800);
    await select(0);
    assert.equal(await name(), 'Mariana');
    await select(2);
    assert.equal(await name(), 'Carlos');
    assert.equal(await db.attendance.count({ where: { userId: id } }), 3);
    await p.click('.ws-new');
    await shot('novo');
    await click('Abrir atendimento existente');
    await p.waitForSelector('.ws-picker button small');
    await shot('pendentes');
    await p.evaluate(() =>
      document.querySelector('.ws-picker button small').closest('button').click(),
    );
    await p.click('[title="Minimizar"]');
    await p.waitForSelector('.ws-dock');
    await click('QuickLinks');
    await shot('minimizado');
    await restore();
    await minimize();
    await p.reload();
    await p.waitForSelector('.ws-dock');
    await p.click('.ws-dock');
    await p.waitForSelector(client);
    assert.equal(await name(), 'Carlos');
    assert.equal(await db.attendance.count({ where: { userId: id } }), 3);
    await wait(800);
    for (let n = 4; n <= 20; n++) {
      await add('Nova ligação', n);
      await wait(700);
      if ([5, 10, 20].includes(n)) {
        assert.equal(await checkBar(n), initialTop);
        const data = await p.evaluate(async () => {
          const start = performance.now();
          for (let j = 0; j < 5; j++) {
            document.querySelectorAll('.ws-tab [role=tab]')[j].click();
            await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
          }
          return {
            ms: (performance.now() - start) / 5,
            heap: performance.memory?.usedJSHeapSize,
            views: document.querySelectorAll('.cm-editor').length,
          };
        });
        console.log(n, data);
        assert.equal(data.views, 2);
      }
    }
    await wait(3000);
    await shot('muitas-abas');
    await p.click('.ws-new');
    await click('Abrir atendimento existente');
    await p.waitForFunction(() =>
      document.querySelector('.ws-picker')?.innerText.includes('Atendimento #19'),
    );
    await shot('numeracao-seletor');
    await p.keyboard.press('Escape');
    await p.waitForSelector('.ws-menu', { hidden: true });
    const numbers = await p.evaluate(() =>
      [...document.querySelectorAll('.ws-tab [role=tab] .truncate')]
        .map((el) => el.textContent)
        .filter((t) => t.startsWith('Atendimento #')),
    );
    assert.equal(numbers.length, 17);
    assert.equal(new Set(numbers).size, 17);
    assert.ok(numbers.includes('Atendimento #19'));
    for (const zoom of [0.8, 1, 1.25, 1.5]) {
      for (const width of [1440, 768, 390]) {
        const size = { width: Math.round(width / zoom), height: Math.round(900 / zoom) };
        if (firefox) await resize(size.width, size.height);
        else await p.setViewport({ ...size, deviceScaleFactor: zoom });
        await checkBar(20);
        if (width === 390 && zoom === 1.5) await shot('compacto');
      }
    }
    await resize(1680, 960);

    const before = await db.attendance.count({ where: { userId: id } });
    assert.equal(before, 20);
    await db.attendance.create({
      data: {
        userId: id,
        type: 'ticket',
        clientName: 'Pendente anterior',
        companyName: firefox ? 'Razão social indisponível' : 'Empresa de demonstração com uma razão social muito extensa LTDA',
        openedAt: new Date(Date.now() - 7 * 86400000),
      },
    });
    const foreign = await db.attendance.create({
      data: { userId: other, type: 'ticket', clientName: 'Fora do escopo' },
    });
    const forbidden = await fetch(origin + '/api/attendances/' + foreign.id, {
      headers: headers(token),
    });
    assert.equal(forbidden.status, 404);
    await p.click('.ws-new');
    await click('Abrir atendimento existente');
    await p.waitForFunction(() =>
      document.querySelector('.ws-picker')?.innerText.includes('Pendente anterior'),
    );
    assert.equal(
      await p.evaluate(() =>
        document.querySelector('.ws-picker').innerText.includes('Fora do escopo'),
      ),
      false,
    );
    await p.evaluate(() =>
      [...document.querySelectorAll('.ws-picker button')]
        .find((b) => b.innerText.includes('Pendente anterior'))
        .click(),
    );
    await p.waitForFunction(
      () => document.querySelector('#attendance-client')?.value === 'Pendente anterior',
    );
    assert.equal(await db.attendance.count({ where: { userId: id } }), before + 1);
    await p.evaluate(() => {
      const tabs = document.querySelectorAll('.ws-tab'),
        dataTransfer = new DataTransfer();
      for (const [node, type] of [
        [tabs[20], 'dragstart'],
        [tabs[2], 'dragover'],
        [tabs[2], 'drop'],
      ])
        node.dispatchEvent(new DragEvent(type, { dataTransfer, bubbles: true, cancelable: true }));
    });
    await p.waitForFunction(() =>
      document.querySelectorAll('.ws-tab')[2].innerText.includes('Pendente anterior'),
    );
    await checkBar(21);
    await clearName();
    await p.keyboard.press('Backspace');
    const company = 'Empresa de demonstração com uma razão social muito extensa LTDA';
    assert.equal(await activeTitle(), firefox ? 'Atendimento #1' : company);
    assert.equal(await p.$('[data-internal-id] button, [aria-label="Copiar ID interno"]'), null);
    assert.ok(await p.$('[data-internal-id]'));
    if (!firefox) {
      assert.ok(await p.$eval('.ws-tab [aria-selected=true] .truncate', el =>
        el.scrollWidth > el.clientWidth && getComputedStyle(el).textOverflow === 'ellipsis' && el.closest('button').title.includes(el.textContent)
      ));
      await shot('razao-social');
    }
    assert.ok(
      await p.$eval('.ws-tab [aria-selected=true]', (el) => /\d{2}\/\d{2}\/\d{4}/.test(el.title)),
    );
    await shot('retroativo');
    await select(0);
    await p.type('#attendance-description', 'A1');
    await select(1);
    await p.type('#attendance-description', 'B2');
    await p.reload();
    await p.waitForSelector('#attendance-client');
    await p.waitForFunction(() => document.querySelectorAll('.ws-tab').length === 21);
    assert.equal(await name(), 'Jorge');
    await select(0);
    assert.equal(await name(), 'Mariana');
    assert.equal(
      await p.evaluate(() => document.querySelector('#attendance-description').value),
      'A1',
    );
    await wait(2500);
    assert.equal(await db.attendance.count({ where: { userId: id } }), before + 1);
    assert.equal(
      await db.attendance.count({ where: { userId: id, descricao: { contains: 'B2' } } }),
      1,
    );
    await p.evaluate(() => {
      const original = window.fetch;
      window.fetch = async (url, options) => {
        if (options?.method === 'PUT' && String(url).includes('/attendances/')) {
          window.fetch = original;
          await new Promise((resolve) => {
            window.finishSave = resolve;
          });
          return new Response('{}', { status: 503 });
        }
        return original(url, options);
      };
    });
    await p.type(client, ' Nome de cliente muito longo'.repeat(3));
    await p.type('#attendance-description', ' Descrição extensa'.repeat(4));
    await checkBar(21);
    const status = () => p.$eval('.ws-save-trigger', (el) => el.getAttribute('aria-label'));
    await p.waitForFunction(() => !!window.finishSave);
    assert.equal(await status(), 'Salvando…');
    await select(1);
    assert.equal(await status(), 'Salvo');
    await select(0);
    assert.equal(await status(), 'Salvando…');
    await checkBar(21);
    await p.click('[title="Minimizar"]');
    await p.waitForSelector('.ws-dock');
    await restore();
    await select(1);
    await p.evaluate(() => window.finishSave());
    await p.waitForSelector('.ws-tab .lucide-circle-alert');
    assert.equal(await status(), 'Salvo');
    await select(0);
    await p.waitForSelector('.ws-save [role=alert]');
    assert.ok((await name()).includes('Nome de cliente muito longo'));
    await checkBar(21);
    assert.equal(await status(), 'Falha ao salvar');
    assert.equal(await p.$('#attendance-form + div .ws-save-status'), null);
    await resize(390, 844);
    await p.focus('.ws-save-trigger');
    await p.waitForSelector('#save-detail');
    await shot('compacto-erro');
    await p.keyboard.press('Escape');
    await p.waitForSelector('#save-detail', { hidden: true });
    await resize(1680, 960);
    await shot('erro');
    await p.click('.ws-save-trigger');
    await anchored('.ws-save-trigger', '#save-detail');
    await shot('detalhes');
    await click('Tentar novamente');
    await p.waitForFunction(() =>
      document.querySelector('.ws-save [role=status]')?.innerText.includes('Salvo'),
    );
    await p.click('.ws-tab[data-active=true] button[aria-label^="Fechar aba"]');
    await p.waitForFunction(() => document.querySelectorAll('.ws-tab').length === 20);
    await checkBar(20);
    assert.deepEqual(errors, []);
  });
