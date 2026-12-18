const test = require('node:test'),
  assert = require('node:assert/strict'),
  { randomUUID } = require('node:crypto');
const url = new URL(process.env.DATABASE_URL);
assert.equal(url.hostname, '127.0.0.1');
assert.equal(url.pathname, '/deskhub_test');
process.env.JWT_SECRET = randomUUID();
const db = require('../src/lib/prisma'),
  express = require('express'),
  jwt = require('jsonwebtoken');
test('Hub real e sincronização de emojis', async (t) => {
  const app = express()
    .use(express.json(), express.static('../frontend/dist'))
    .use('/api', require('../src/routers/routes'));
  const server = app.listen(0, '127.0.0.1');
  await require('events').once(server, 'listening');
  const id = randomUUID(),
    origin = 'http://127.0.0.1:' + server.address().port;
  const browser = await require('puppeteer').launch({
    executablePath: process.env.CHROME_BIN || '/usr/bin/chromium',
    args: process.env.CHROME_TEST_ARGS?.split(' ') ?? [],
  });
  await db.user.create({
    data: {
      id,
      name: 'Equipe de suporte',
      email: id + '@example.invalid',
      password: '!',
    },
  });
  await db.emoji.create({
    data: {
      userId: id,
      name: 'Pedido em revisão',
      value: '![pedido](demo/item.png)',
    },
  });
  t.after(async () => {
    await browser.close();
    server.close();
    for (const model of ['attendance', 'emoji', 'dailyKpi'])
      await db[model].deleteMany({ where: { userId: id } });
    await db.user.delete({ where: { id } });
    await db.$disconnect();
  });
  const token = jwt.sign({ id, role: 'user' }, process.env.JWT_SECRET);
  const outside = [],
    errors = [];
  async function page() {
    const p = await browser.newPage();
    p.setDefaultTimeout(5000);
    await p.setViewport({ width: 1366, height: 768 });
    p.on('pageerror', (e) => errors.push(e.message));
    await p.setRequestInterception(true);
    p.on('request', (r) => {
      if (!r.url().startsWith(origin) && /^http/.test(r.url())) {
        if (/imgur|brasilapi/.test(r.url())) outside.push(r.url());
        return r.abort();
      }
      return r.continue();
    });
    await p.evaluateOnNewDocument(
      (v) => localStorage.setItem('deskhub_token', v),
      token,
    );
    await p.goto(origin);
    return p;
  }
  const p = await page();
  const delay = (ms) => new Promise((r) => setTimeout(r, ms));
  async function shot(name, target = p) {
    await delay(180);
    if (process.env.SHOTS340)
      await target.screenshot({
        path: process.env.SHOTS340 + '/' + name + '.png',
      });
  }
  async function click(label, target = p) {
    await target.waitForFunction(
      (q) =>
        [...document.querySelectorAll('button')].some(
          (b) => b.innerText.trim() === q,
        ),
      {},
      label,
    );
    await target.evaluate(
      (q) =>
        [...document.querySelectorAll('button')]
          .find((b) => b.innerText.trim() === q)
          .click(),
      label,
    );
  }
  await click('Emojis');
  const edit = '.em-hub article [title="Editar emoji"]',
    field = '.em-dialog input',
    save = '.em-dialog .em-primary';
  await p.waitForFunction(
    () => document.querySelectorAll('.em-hub article').length === 21,
  );
  await p.click(edit);
  await p.waitForSelector('[data-symbol]');
  await shot('01-legado');
  assert.equal((await p.$$('[data-symbol]')).length, 47);
  for (const opt of await p.$$('[data-symbol]')) {
    await opt.click();
    assert.equal(
      await opt.evaluate((el) => el.getAttribute('aria-pressed')),
      'true',
    );
  }
  await p.click('[data-symbol=Package]');
  await p.type('input[placeholder=preferencias]', 'pedidox');
  await p.click('[title="#175676"]');
  await shot('02-azul');
  await p.click('[title="#DC2626"]');
  await shot('03-vermelho');
  await p.click(save);
  await p.waitForSelector(save, { hidden: true });
  assert.equal(
    (await db.emoji.findFirst({ where: { userId: id } })).command,
    'pedidox',
  );
  await click('Novo Cadastro');
  await p.waitForSelector(save);
  await p.type(field, 'Entrega expressa');
  await p.type('input[placeholder=preferencias]', 'entrega');
  const raw = '![entrega](demo/entrega(a).png)';
  await p.type('.em-dialog textarea', raw);
  await p.click('[data-symbol=Truck]');
  await p.click('[title="#16A34A"]');
  await shot('04-novo');
  await p.setViewport({ width: 390, height: 844 });
  await shot('05-mobile');
  assert.ok(
    await p.$eval('.em-content', (el) => el.scrollWidth <= el.clientWidth),
  );
  await p.click(save);
  await p.waitForSelector(save, { hidden: true });
  await p.setViewport({ width: 1920, height: 1080 });
  await shot('06-hub');
  await p.evaluate(() => document.documentElement.classList.add('dark'));
  await shot('07-escuro');
  await p.reload();
  await click('Emojis');
  await p.waitForSelector('[title="Entrega expressa"]');
  await p.click(edit);
  await p.waitForSelector(save);
  await p.type(field, ' editado');
  await p.keyboard.press('Escape');
  await p.waitForSelector('.dh-panel');
  await click('Descartar');
  await p.waitForSelector(save, { hidden: true });
  assert.deepEqual(errors, []);
  assert.deepEqual(outside, []);
});
