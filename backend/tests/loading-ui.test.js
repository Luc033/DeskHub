const test = require('node:test');
const assert = require('node:assert/strict');
const { once } = require('node:events');
const path = require('node:path');
const express = require('express');
const puppeteer = require('puppeteer');

for (const firefox of [false, true]) {
  test('Carregamento, erro e nova tentativa - ' + (firefox ? 'Firefox' : 'Chromium'), async t => {
    const app = express();
    const gates = new Map();
    function hold(endpoint) {
      const { promise, resolve } = Promise.withResolvers();
      gates.set(endpoint, promise);
      return status => {
        gates.delete(endpoint);
        resolve(status);
      };
    }
    const start = hold('/me');
    const catalog = hold('/messages');
    app.use('/api', async (req, res) => {
      const status = await gates.get(req.path);
      const data = {
        '/me': { id: 'test', name: 'Teste', role: 'user' },
        '/emojis/catalog': { version: 'test', items: [], visuals: [] },
        '/settings/kpi': { dailyCallTarget: 5, dailyTicketTarget: 5, attendanceRateTarget: 90, dailyPauseLimitMins: 90 },
      };
      res.set('X-DeskHub-Session', 'test').status(status || 200).json(data[req.path] || []);
    });
    app.use(express.static(path.resolve(__dirname, '../../frontend/dist')));
    const server = app.listen(0, '127.0.0.1');
    t.after(() => {
      server.closeAllConnections();
      server.close();
    });
    await once(server, 'listening');
    const browser = await puppeteer.launch(firefox
      ? { browser: 'firefox', executablePath: process.env.FIREFOX_BIN }
      : { executablePath: process.env.CHROME_BIN, args: process.env.CHROME_TEST_ARGS?.split(' ') ?? [] });
    t.after(() => browser.close());
    const page = await browser.newPage();
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    const click = async text => {
      const button = await page.waitForFunction(label =>
        [...document.querySelectorAll('button')].find(b => b.innerText.trim() === label && b.getClientRects().length), {}, text);
      await button.evaluate(el => el.click());
    };
    await require('./viewport')(page, 1280, 800);
    await page.goto('http://127.0.0.1:' + server.address().port, { waitUntil: 'domcontentloaded' });
    await page.waitForSelector('[role=status] .dh-orbit');
    // KPI data starts with the session, the daily list starts when its page opens.
    const history = hold('/attendances');
    const daily = hold('/kpis');
    start(200);
    await page.waitForSelector('main .dh-placeholder');
    assert.equal(await page.evaluate(() => document.body.innerText.includes('Nenhuma mensagem encontrada.')), false);
    catalog(503);
    await page.waitForSelector('main [role=alert]');
    assert.equal(await page.$('main .dh-placeholder'), null);
    await click('Tentar novamente');
    await page.waitForFunction(() => document.body.innerText.includes('Nenhuma mensagem encontrada.'));
    await click('Atendimentos');
    await page.waitForSelector('[data-shape=attendance]');
    assert.equal(await page.$$eval('[data-shape=stat]', rows => rows.length), 4);
    daily(200);
    history(500);
    await page.waitForFunction(() => document.body.innerText.includes('Não foi possível carregar os atendimentos'));
    await click('Tentar novamente');
    await page.waitForSelector('main .dh-placeholder', { hidden: true });
    const metrics = hold('/kpis');
    await click('KPI');
    await page.waitForSelector('[data-shape=panel]');
    assert.ok(await page.$eval('[data-shape=panel]', el => el.clientWidth > 900));
    metrics(200);
    await page.waitForFunction(() => document.body.innerText.includes('DeskHub KPIs'));
    assert.equal(await page.$('main .dh-placeholder'), null);
    assert.deepEqual(errors, []);
  });
}
