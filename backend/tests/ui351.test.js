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
    'Histórico e seleção · ' + (firefox ? 'Firefox' : 'Chromium'),
    { skip: firefox && !process.env.FIREFOX_BIN },
    async (t) => {
      const id = randomUUID();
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
        await db.dailyKpi.deleteMany({ where: { userId: id } });
        await db.user.deleteMany({ where: { id } });
        await db.$disconnect();
      });
      await db.user.create({
        data: { id, name: 'Operador Teste', email: id + '@example.invalid', password: '!' },
      });
      for (const [i, type] of ['phone', 'ticket', 'phone'].entries()) {
        const openedAt = new Date(Date.UTC(2024, 10, 11 + i, 16));
        await db.attendance.create({
          data: {
            userId: id,
            openedAt,
            type,
            descricao: [
              'Revisão de cadastro fiscal',
              'Cadastro de novos produtos',
              'Cadastro de parâmetros de emissão',
            ][i],
            category: 'Fiscal',
            status: i === 1 ? 'finalized' : 'in_progress',
            closedAt: i === 1 ? new Date(+openedAt + 720000) : null,
            companyName: i === 2 ? null : 'Empresa de demonstração ' + (i + 1),
            ticket: i === 1 ? '#1234' : null,
            tratativa: i === 1 ? 'Orientação de teste concluída.' : null,
          },
        });
      }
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
      await p.goto(origin, { waitUntil: 'load' });
      // Reloading during a pending font request raises a page error in Firefox.
      await p.waitForSelector('input[type=email]');
      const loaded = await p.evaluate(async () => {
        const weights = [400, 500, 600, 700];
        const faces = await Promise.all(weights.map(w => document.fonts.load(w + ' 16px Inter')));
        await document.fonts.ready;
        return faces.map(group => group.some(face => face.status === 'loaded'));
      });
      assert.deepEqual(loaded, [true, true, true, true]);
      await require('./browserSession').signIn(p,origin,await require('../src/lib/sessions').issue(id));
      await p.reload({ waitUntil: 'domcontentloaded' });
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
      await p.waitForFunction(() => document.querySelectorAll('.ds-group .dh-btn').length === 3);
      await shots('grupos-vazios', '.ds-settings');
      await db.descriptionShortcut.createMany({
        data: Array.from({ length: 30 }, (_, i) => ({
          userId: id,
          modifier: ['none', 'shift', 'ctrl_shift'][Math.floor(i / 10)],
          digit: (i + 1) % 10,
          name: 'Modelo ' + (i + 1),
          description: 'Orientação de cadastro '.repeat(20),
        })),
      });
      await click('KPI', true);
      await p.waitForSelector('.dh-history');
      await click('Atendimentos', true);
      await p.waitForFunction(() => document.querySelectorAll('.ds-group article').length === 30);
      assert.ok(await p.$eval('.ds-settings header button', (el) => el.disabled));
      await resize(390, 844);
      assert.ok(await p.$eval('.ds-settings', (el) => el.scrollWidth <= el.clientWidth + 1));
      await resize(1440, 960);
      await click('KPI', true);
      await p.waitForSelector('.dh-history summary');
      await p.click('.dh-history summary');
      await p.select('.dh-history select', '1');
      await p.evaluate(() =>
        document.querySelectorAll('.dh-history input[type=date]').forEach((el, i) => {
          Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(
            el,
            i ? '2024-11-18' : '2024-11-11',
          );
          el.dispatchEvent(new Event('input', { bubbles: true }));
        }),
      );
      await p.evaluate(() =>
        document.querySelectorAll('.dh-history input[type=checkbox]').forEach((el) => el.click()),
      );
      await p.type('[aria-label="Perdidas por dia"]', '2');
      const incrementHours = '.dh-history button[aria-label="Aumentar Horas"]';
      await p.waitForSelector(incrementHours, { visible: true });
      await p.focus(incrementHours);
      await p.keyboard.press('Enter');
      async function reviewHistory() {
        const submit = await p.waitForSelector('.dh-history form button.dh-primary:not(:disabled)', { visible: true });
        assert.equal(await submit.evaluate(el => el.textContent.trim()), 'Revisar e salvar');
        await submit.evaluate(el => el.click());
      }
      await shots('historico', '.dh-history');
      await reviewHistory();
      await p.waitForSelector('dialog[open]');
      await shots('previa');
      assert.match(await p.$eval('dialog', (d) => d.innerText), /12 perdidas/);
      await p.keyboard.press('Escape');
      await p.waitForSelector('dialog', { hidden: true });
      const kpis = () => db.dailyKpi.count({ where: { userId: id } });
      assert.equal(await kpis(), 0);
      await reviewHistory();
      await click('Confirmar ajuste');
      await p.waitForSelector('dialog', { hidden: true });
      assert.equal(await kpis(), 6);
      await click('Atendimentos');
      await p.waitForSelector('.dh-collapsed');
      await p.click('[aria-label="Pesquisar atendimentos"]');
      await p.type('[aria-label="Pesquisa histórica"]', 'cadastro');
      await p.waitForSelector('.dh-results mark');
      await p.evaluate(() => {
        document.body.style.zoom = '125%';
      });
      assert.ok(await p.$eval('.dh-results', (el) => el.scrollWidth <= el.clientWidth + 1));
      await p.evaluate(() => {
        document.body.style.zoom = '';
      });
      await shots('resultados');
      async function checkEntrance(origin, readOnly) {
        const panel = '[data-attendance-open="' + origin + '"] > div:first-child';
        await p.waitForSelector(panel);
        assert.equal(await p.$eval('#attendance-description', el => el.readOnly), readOnly);
        assert.deepEqual(await p.$eval(panel, el => {
          const style = getComputedStyle(el);
          return [style.animationName, style.animationDuration];
        }), ['attendance-expand', '0.62s']);
      }
      await p.evaluate(() => {
        window.exits = [];
        document.addEventListener('animationstart', e => {
          if (e.animationName === 'attendance-collapse') {
            window.exits.push([e.target.inert, getComputedStyle(e.target).animationDuration]);
          }
        });
      });
      // Resolve the visible card after each list transition, including after
      // deleting a selection and restoring the search results.
      const clickCard = async selector => {
        await p.waitForFunction(css => {
          const card=document.querySelector(css);
          return card?.getClientRects().length && !card.closest('[inert]') &&
            !document.querySelector('dialog[open], [data-workspace-phase="minimizing"]');
        },{},selector);
        await p.click(selector);
      };
      for (const finalized of [true, false]) {
        await clickCard(finalized ? '.dh-results article:not(.progress) h4' : '.dh-results article.progress h4');
        await checkEntrance('card', finalized);
        await p.waitForSelector('[data-workspace-phase="open"]');
        if (finalized) await p.click('.ws-tab[data-active=true] button[aria-label^="Fechar aba"]');
        else await p.mouse.click(4, 4);
        await p.waitForSelector('#attendance-form', {hidden:true});
        await p.waitForSelector('.dh-results mark');
      }
      assert.deepEqual(await p.evaluate(() => window.exits), [[true, '0.62s'], [true, '0.62s']]);
      if (!firefox) {
        await p.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'reduce' }]);
        await clickCard('.dh-results article:not(.progress) h4');
        await p.waitForSelector('[data-workspace-phase="open"] #attendance-form');
        await click('Copiar e fechar');
        await p.waitForSelector('#attendance-form', {hidden:true});
        assert.equal(await p.evaluate(() => window.copied.at(-1)), 'Orientação de teste concluída.');
        assert.equal(await p.evaluate(() => window.exits.length), 2);
        await p.emulateMediaFeatures([]);
      }
      await resize(390, 844);
      assert.ok(await p.$eval('.dh-results', (el) => el.scrollWidth <= el.clientWidth + 1));
      await resize(1440, 960);
      await click('Selecionar atendimentos');
      assert.ok(await p.$eval('.dh-delete', (b) => b.disabled));
      await p.focus('.dh-check input');
      await p.keyboard.press(' ');
      await clickCard('.dh-results article:nth-child(2) h4');
      await p.waitForSelector('.dh-results article:nth-child(2)[data-picked=true]');
      await shots('selecao');
      await click('Excluir selecionados (2)');
      await shots('excluir');
      assert.doesNotMatch(await p.$eval('dialog', (d) => d.innerText), /Empresa de demonstração/);
      await p.keyboard.press('Escape');
      await p.waitForSelector('dialog', { hidden: true });
      assert.equal((await p.$$('.dh-check input:checked')).length, 2);
      await click('Limpar seleção');
      await clickCard('.dh-results article h4');
      await p.select('[aria-label="Ordenação"]', 'old');
      await p.waitForSelector('.dh-results mark');
      assert.equal((await p.$$('.dh-check')).length, 0);
      await clickCard('.dh-results article h4');
      await p.waitForSelector('[data-workspace-phase="open"] .ws-minimize');
      await p.click('.ws-minimize');
      await p.waitForSelector('.ws-dock');
      assert.deepEqual(await p.evaluate(()=>window.exits.at(-1)),[true,'0.62s']);
      assert.equal(await p.evaluate(()=>window.exits.length),3);
      await click('Selecionar atendimentos');
      await clickCard('.dh-results article h4');
      await clickCard('.dh-results article:nth-child(2) h4');
      await click('Excluir selecionados (2)');
      await p.type('dialog input', 'EXCLUIR');
      const draftKey = 'deskhub:attendance-draft:v2:' + id;
      const first = await db.attendance.findFirst({
        where: { userId: id },
        orderBy: { openedAt: 'asc' },
      });
      await p.evaluate(
        (key, row) =>
          localStorage.setItem(
            key,
            JSON.stringify({
              userId: row.userId,
              attendanceType: row.type,
              draftId: row.id,
              revision: 0,
              schemaVersion: 2,
              form: {},
            }),
          ),
        draftKey,
        first,
      );
      await click('Excluir 2 atendimentos');
      await p.waitForSelector('dialog [role=alert]');
      assert.equal(await db.attendance.count({ where: { userId: id } }), 3);
      await p.evaluate((key) => localStorage.removeItem(key), draftKey);
      await p.evaluate(k=>localStorage.setItem(k,String(Date.now()+120000)), 'dh:editing:'+id+':'+first.id+':closed');
      if (firefox)
        await p.evaluate(() => {
          const request = window.fetch;
          window.fetch = async (...args) => {
            const result = await request(...args);
            if (args[1]?.method === 'DELETE' && result.ok) throw new Error('Resposta perdida');
            return result;
          };
        });
      await click('Excluir 2 atendimentos');
      await p.waitForSelector('dialog', { hidden: true });
      await p.waitForFunction(() => document.querySelectorAll('.dh-results article').length === 1);
      await p.waitForSelector('.ws-dock',{hidden:true});
      assert.equal(await kpis(), 6);
      await db.attendance.createMany({
        data: Array.from({ length: 25 }, (_, i) => ({
          userId: id,
          type: 'phone',
          descricao: 'Paginação ' + i,
          openedAt: new Date('2024-02-15T15:00Z'),
        })),
      });
      await p.click('[aria-label="Limpar busca"]');
      await p.type('[aria-label="Pesquisa histórica"]', 'paginação');
      await p.waitForFunction(() => document.querySelectorAll('.dh-results article').length === 24);
      await click('Selecionar atendimentos');
      await p.click('.dh-results article h4');
      await click('Carregar mais resultados');
      await p.waitForFunction(() => document.querySelectorAll('.dh-results article').length === 25);
      assert.equal((await p.$$('.dh-check input:checked')).length, 1);
      await click('Encerrar pesquisa');
      assert.equal((await p.$$('.dh-check')).length, 0);
      if (!firefox) {
        await p.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'reduce' }]);
        await p.hover('.dh-new');
        assert.equal(
          await p.$eval(
            '.dh-new',
            (el) => el.getAnimations({ subtree: true }).filter((a) => a.animationName).length,
          ),
          0,
        );
        await p.mouse.move(0, 0);
        await p.emulateMediaFeatures([]);
      }
      await p.hover('.dh-new');
      if (!firefox) {
        assert.match(await p.$eval('.dh-new', (el) => getComputedStyle(el).backgroundImage), /linear-gradient/);
        await wait(900);
        assert.equal(await p.$$eval('.dh-new i', items => items.filter(el =>
          el.getAnimations().some(a => a.playState === 'running' && a.effect.getComputedTiming().currentIteration >= 1)
        ).length), 8);
        await p.mouse.move(0, 0);
        await p.waitForFunction(() => !document.querySelector('.dh-new i').getAnimations().length);
        await p.hover('.dh-new');
        assert.equal(await p.$$eval('.dh-new i', (items) =>
          items.filter((el) => getComputedStyle(el).animationName === 'dust').length), 8);
        await p.evaluate(() =>
          document
            .querySelector('.dh-new')
            .getAnimations({ subtree: true })
            .forEach((a) => {
              a.pause();
              a.currentTime = 165;
            }),
        );
        await shots('novo');
        await p.evaluate(() =>
          document
            .querySelector('.dh-new')
            .getAnimations({ subtree: true })
            .forEach((a) => a.cancel()),
        );
      }
      await p.evaluate(() => {
        const el = document.querySelector('.dh-new');
        el.click();
        el.click();
      });
      await checkEntrance('new', false);
      assert.equal((await p.$$('#attendance-form')).length, 1);
      if (!firefox) {
        for (const time of [60, 240, 620]) {
          await p.evaluate(
            (time) =>
              document
                .getAnimations()
                .filter((a) => ['attendance-expand', 'dim', 'impulse', 'burst'].includes(a.animationName))
                .forEach((a) => {
                  a.pause();
                  a.currentTime = time;
                }),
            time,
          );
          await shots('abertura-' + time);
        }
      }
      await p.click('.ws-tab[data-active=true] button[aria-label^="Fechar aba"]');
      await p.waitForSelector('#attendance-form', {hidden:true});
      assert.equal(await p.evaluate(() => window.exits.length), 4);
      assert.deepEqual(errors, []);
    },
  );
