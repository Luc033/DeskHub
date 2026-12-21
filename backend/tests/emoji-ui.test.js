const test = require('node:test'),
  assert = require('node:assert/strict'),
  { randomUUID } = require('node:crypto');
const url = new URL(process.env.DATABASE_URL);
assert.equal(url.hostname, '127.0.0.1');
assert.equal(url.pathname, '/deskhub_test');
process.env.JWT_SECRET = randomUUID();
const db = require('../src/lib/prisma'),
  express = require('express');
test('Hub real e sincronização de emojis', async (t) => {
  const app = express()
    .use(express.json(), express.static('../frontend/dist'))
    .use('/api', require('../src/routers/routes'));
  const server = app.listen(0, '127.0.0.1');
  const id = randomUUID();
  let browser;
  t.after(async () => {
    server.close();
    server.closeAllConnections();
    try {
      await browser?.close();
    } finally {
      try {
        for (const model of ['attendance', 'emoji', 'dailyKpi'])
          await db[model].deleteMany({ where: { userId: id } });
        await db.user.deleteMany({ where: { id } });
      } finally {
        await db.$disconnect();
      }
    }
  });
  await require('events').once(server, 'listening');
  const origin = 'http://127.0.0.1:' + server.address().port;
  browser = await require('puppeteer').launch({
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

  const token = await require('../src/lib/sessions').issue(id);
  const outside = [],
    errors = [];
  let offline = false;
  async function page() {
    const p = await browser.newPage();
    p.setDefaultTimeout(Number(process.env.DESKHUB_UI_TIMEOUT || 5000));
    await p.setViewport({ width: 1366, height: 768 });
    p.on('pageerror', (e) => errors.push(e.message));
    await p.setRequestInterception(true);
    p.on('request', (r) => {
      if (offline && r.url().endsWith('/emojis/catalog'))
        return r.respond({ status: 503, body: '{}' });
      if (!r.url().startsWith(origin) && /^http/.test(r.url())) {
        if (/imgur|brasilapi/.test(r.url())) outside.push(r.url());
        return r.abort();
      }
      return r.continue();
    });
    await require('./browserSession').signIn(p,origin,token);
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
  await browser
    .defaultBrowserContext()
    .overridePermissions(origin, ['clipboard-read', 'clipboard-write']);
  await p.click('[title="Copiar código"]');
  assert.equal(
    await p.evaluate(() => navigator.clipboard.readText()),
    '![pedido](demo/item.png)',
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
  await shot('07-hub-escuro');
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
  const q = await page();
  await click('Atendimentos', q);
  await q.waitForSelector('.dh-collapsed');
  await click('Novo', q);
  const editor = '#tratativa-textarea',
    notes = '#anotacoes-textarea',
    picker = 'button[aria-label="Hub — Tratativa Final"]';
  const ctrl = async (k) => {
    await q.keyboard.down('Control');
    await q.keyboard.press(k);
    await q.keyboard.up('Control');
  };
  const draft = () =>
    q.evaluate(
      (id) =>
        JSON.parse(localStorage.getItem(Object.keys(localStorage).find(key=>key.startsWith('deskhub:attendance-draft:v3:' + id+':')))),
      id,
    );
  await q.waitForSelector(editor);
  await q.focus(editor);
  await ctrl('a');
  await q.keyboard.type('Acesse aqui');
  await q.keyboard.press('Home');
  await q.keyboard.press('ArrowRight');
  await q.click(picker);
  await q.click('.dh-menu:popover-open button:nth-child(3)');
  await q.waitForSelector('.dh-menu:popover-open:has(input[aria-label="Buscar no Hub"])');
  await shot('08-seletor', q);
  await click('Cadastrar novo emoji', q);
  await q.waitForSelector('dialog[aria-label="Novo emoji"] textarea');
  await q.type('dialog[aria-label="Novo emoji"] input', 'Novo atalho');
  await q.type('dialog[aria-label="Novo emoji"] textarea', '🙂');
  await shot('09-cadastro-atendimento', q);
  await click('Salvar', q);
  await q.waitForSelector('dialog[aria-label="Novo emoji"]', { hidden: true });
  await q.click(picker);
  await q.click('.dh-menu:popover-open button:nth-child(3)');
  await q.waitForFunction(() =>
    document.querySelector('.dh-menu:popover-open:has(input[aria-label="Buscar no Hub"])')?.innerText.includes('Novo atalho'),
  );
  // Autosave may already have acknowledged and removed the local draft.
  const current =
    (await draft())?.form ??
    (await db.attendance.findFirstOrThrow({ where: { userId: id } }));
  assert.equal(current.tratativa, 'Acesse aqui');
  await q.click('.dh-menu:popover-open:has(input[aria-label="Buscar no Hub"]) input');
  await q.keyboard.type('entrega', { delay: 30 });
  await q.keyboard.press('Enter');
  await q.waitForSelector('.dh-menu:popover-open:has(input[aria-label="Buscar no Hub"])', { hidden: true });
  assert.equal((await draft()).form.tratativa, 'A' + raw + 'cesse aqui');
  await ctrl('z');
  await ctrl('a');
  await q.keyboard.type(':entrega', { delay: 35 });
  await q.waitForSelector('[role=listbox] li .lucide-truck');
  await shot('10-autocomplete', q);
  await q.keyboard.press('Enter');
  await q.focus(notes);
  assert.equal((await draft()).form.tratativa, raw);
  await q.waitForSelector('.dh-inline-image .lucide-truck');
  await shot('11-formatado', q);
  await q.click('[aria-label="Mostrar Markdown bruto — tratativa"]');
  await shot('12-bruto', q);
  await q.click('[aria-label="Mostrar prévia formatada — tratativa"]');
  await delay(2000);
  await q.waitForFunction(
    (id) => !localStorage.getItem(Object.keys(localStorage).find(key=>key.startsWith('deskhub:attendance-draft:v3:' + id+':'))),
    {},
    id,
  );
  const before = await draft();
  const persisted = () =>
    db.attendance.findFirstOrThrow({ where: { userId: id } });
  const original = await persisted();
  assert.equal(original.tratativa, raw);
  let writes = 0;
  q.on('request', (r) => {
    if (r.url().includes('/api/attendances') && r.method() !== 'GET') writes++;
  });
  await p.bringToFront();
  await p.waitForSelector('[title="Entrega expressa"]');
  await p.$eval('[title="Entrega expressa"]', (el) =>
    el.closest('article').querySelector('[title="Editar emoji"]').click(),
  );
  await p.waitForSelector(save);
  await p.click('[data-symbol=Heart]');
  await p.click('[title="#DC2626"]');
  await p.click(save);
  await p.waitForSelector(save, { hidden: true });
  await q.waitForSelector('.dh-inline-image .lucide-heart');
  await p.waitForSelector('[title="Entrega expressa"]');
  await p.$eval('[title="Entrega expressa"]', (el) =>
    el.closest('article').querySelector('[title="Editar emoji"]').click(),
  );
  await p.waitForSelector(save);
  await p.$eval('.em-dialog textarea', (e) => e.select());
  await p.keyboard.type('![novo](demo/novo.png)');
  await p.click('[data-symbol=Star]');
  await p.click(save);
  await p.waitForSelector(save, { hidden: true });
  await q.bringToFront();
  await delay(1700);
  assert.deepEqual(await draft(), before);
  assert.equal(writes, 0);
  assert.deepEqual(await persisted(), original);
  await q.waitForSelector('.dh-inline-image .lucide-heart');
  await shot('13-historico', q);
  await q.focus(editor);
  await ctrl('z');
  assert.equal((await draft()).form.tratativa, ':entrega');
  await ctrl('y');
  assert.equal((await draft()).form.tratativa, raw);
  await q.click(picker);
  await q.evaluate(() =>
    [...document.querySelectorAll('button')]
      .find(
        (b) =>
          b.innerText.trim() === 'Novo' &&
          !b.closest('main > header') &&
          b.parentElement.innerText.includes('Emojis'),
      )
      .click(),
  );
  await q.click('.dh-quick [role=combobox]');
  await q.click('.dh-quick [role=option][title="Emoji"]');
  await q.waitForSelector(save);
  await q.type(field, 'Pessoal');
  await q.type('.em-dialog textarea', '✅');
  await q.click(save);
  await q.waitForSelector(save, { hidden: true });
  assert.ok(
    await db.emoji.findFirst({ where: { name: 'Pessoal', userId: id } }),
  );
  for (const def of require('../src/emojis/generated').defaults) {
    for (const [selector, key] of [
      [editor, 'tratativa'],
      [notes, 'notes'],
    ]) {
      await q.focus(selector);
      await ctrl('a');
      await q.keyboard.type(':' + def.command);
      await q.waitForFunction(
        (cmd) =>
          document
            .querySelector('[role=listbox]')
            ?.parentElement.querySelector('span.ml-auto')?.textContent ===
          ':' + cmd,
        {},
        def.command,
      );
      await q.keyboard.press('Enter');
      assert.equal((await draft()).form[key], def.value);
    }
  }
  await q.click(picker);
  await q.click('.dh-menu:popover-open button:nth-child(3)');
  await q.waitForSelector('.dh-menu:popover-open:has(input[aria-label="Buscar no Hub"])');
  await q.keyboard.press('Escape');
  await q.waitForSelector('.dh-menu:popover-open:has(input[aria-label="Buscar no Hub"])', { hidden: true });
  await p.bringToFront();
  const confirmAction = async (label) => {
    await p.waitForSelector('.dh-panel');
    await p.evaluate(
      (label) =>
        [...document.querySelectorAll('.dh-panel button')]
          .find((b) => b.innerText.trim() === label)
          .click(),
      label,
    );
    await p.waitForSelector('.dh-panel', { hidden: true });
  };
  await click('Arquivar');
  await confirmAction('Arquivar');
  await click('Arquivados');
  await shot('15-arquivados');
  await click('Reativar');
  await confirmAction('Reativar');
  await click('Ativos');
  await click('Novo Cadastro');
  await p.waitForSelector(save);
  await p.type(field, 'Duplicado');
  await p.type('input[name=command]', 'entrega');
  await p.type('.em-dialog textarea', '🙂');
  await p.click(save);
  await p.waitForSelector('.em-dialog [role=alert]');
  assert.equal(
    await p.$eval('input[name=name]', (el) => el.value),
    'Duplicado',
  );
  await shot('14-conflito');
  await p.keyboard.press('Escape');
  await p.waitForSelector('.dh-panel');
  await click('Descartar');
  await p.waitForSelector(save, { hidden: true });
  offline = true;
  await p.evaluate(() => window.dispatchEvent(new Event('focus')));
  await p.waitForSelector('.em-hub [role=alert]');
  await p.waitForSelector('[title="Entrega expressa"]');
  offline = false;
  await click('Tentar novamente');
  await p.waitForSelector('.em-hub [role=alert]', { hidden: true });
  assert.deepEqual(errors, []);
  assert.deepEqual(outside, []);
});
