// Run on a fresh disposable DB after building the client. Real public lookup is opt-in.
const assert = require('node:assert/strict');
const { randomUUID } = require('node:crypto');
const { once } = require('node:events');
const fs = require('node:fs');
const express = require('express');
const url = new URL(process.env.DATABASE_URL);
assert.equal(url.hostname, '127.0.0.1');
assert.match(url.pathname, /^\/ui(ff)?390[0-9]*_test$/);
process.env.JWT_SECRET = randomUUID();
const db = require('../src/lib/prisma');
const { issue } = require('../src/lib/sessions');
const { record, store } = require('../src/services/bible/acquisition');
const firefox = process.argv.includes('--firefox');
const browserType = firefox ? 'firefox' : 'chromium';
const out = '../report/390/' + browserType;
fs.mkdirSync(out, { recursive: true });

async function run() {
  const id = randomUUID(),
    normal = randomUUID(),
    errors = [],
    requests = [];
  await db.user.createMany({
    data: [id, normal].map((key) => ({
      id: key,
      name: key === id ? 'Ana Souza' : 'Beto Lima',
      email: key.slice(0, 6) + '@example.invalid',
      password: '!',
      role: key === id ? 'admin' : 'user',
    })),
  });
  const app = express().use(express.json()).use(express.static(process.env.QA_BUILD || '../frontend/dist'));
  let alert = false;
  app.get('/api/alerts', (req, res, next) =>
    alert
      ? res.json([
          {
            id: 'fixture',
            type: 'incidente',
            status: 'active',
            title: 'Manutenção programada',
            createdAt: new Date(),
          },
        ])
      : next(),
  );
  app.use('/api', require('../src/routers/routes'));
  const server = app.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const origin = 'http://127.0.0.1:' + server.address().port;
  process.env.CORS_ORIGINS = origin;
  let browser;
  try {
    browser = await require(process.env.PW_QA)[browserType].launch({
      headless: true,
      executablePath: firefox ? process.env.FIREFOX_BIN : process.env.CHROME_BIN,
    });
    const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    async function login(userId) {
      await context.addCookies([
        {
          name: '__Host-deskhub',
          value: await issue(userId),
          domain: '127.0.0.1',
          path: '/',
          secure: true,
          httpOnly: true,
          sameSite: 'Strict',
        },
      ]);
    }
    await login(id);
    const page = await context.newPage();
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('request', (r) => requests.push(new URL(r.url()).pathname));
    page.setDefaultTimeout(22000);
    const button = (name) => page.getByRole('button', { name, exact: true });
    const shot = async (name) => {
      await page.waitForTimeout(380);
      await page.screenshot({ path: out + '/' + name + '.png' });
      console.log(name);
    };
    const settings = origin + '/?sistema=';
    await page.goto(settings + 'geral');
    await page.getByText('Portabilidade de dados').waitFor();
    assert.equal(requests.includes('/api/users'), false);
    assert.equal(requests.includes('/api/settings/ai'), false);
    await shot('01-geral');
    await button('IA Multi-Provider').click();
    const prompt = page.getByLabel('Prompt de classificação');
    await prompt.waitFor();
    await shot('02-ia');
    await prompt.fill('Texto de teste');
    await page.goBack();
    await button('Cancelar').click();
    await page.locator('dialog').waitFor({ state: 'hidden' });
    assert.equal(await prompt.inputValue(), 'Texto de teste');
    await page.waitForURL(settings + 'ia');
    await button('Usuários').click();
    await page.locator('dialog button.dh-delete').click();
    await button('Novo usuário').waitFor();
    await page.getByText('Beto Lima').waitFor();
    assert.equal(await prompt.count(), 0);
    await shot('03-usuarios');
    await button('Novo usuário').click();
    await page.locator('dialog input[data-initial]').waitFor();
    await shot('04-cadastro');
    await page.locator('dialog .dh-choice').click();
    await page.getByRole('option', { name: 'Administrador' }).click();
    await page.keyboard.press('Escape');
    await page.locator('dialog').waitFor({ state: 'hidden' });
    await page.goBack();
    await prompt.waitFor();
    await page.goForward();
    await button('Novo usuário').waitFor();
    await button('Console inferior').click();
    await button('Atualizar acervo').waitFor();
    assert.equal(await db.bibleVerse.count(), 0);
    await shot('05-vazio');
    await button('Parâmetros avançados').click();
    await shot('06-avancado');
    await page.getByRole('combobox', { name: 'Livros elegíveis' }).click();
    await page.getByRole('option', { name: 'Livro específico' }).click();
    assert.ok(await button('Aplicar parâmetros').isDisabled());
    await page.getByRole('combobox', { name: 'Livro da Bíblia' }).click();
    await page.getByRole('option', { name: 'João', exact: true }).click();
    await button('Aplicar parâmetros').click();
    await button('Salvar alterações').click();
    await page.getByText('Alterações pendentes', { exact: true }).waitFor({ state: 'hidden' });
    assert.equal((await db.bibleControl.findUniqueOrThrow({ where: { id: 1 } })).config.scope, 'JHN');
    await page.locator('dialog').waitFor({ state: 'hidden' });
    if (process.env.QA_LIVE === '1') {
      const result = page.waitForResponse((r) => r.url().endsWith('/console/acquire'));
      await button('Atualizar acervo').click();
      assert.equal((await (await result).json()).result, 'added');
    } else {
      await store(db, {
        bookId: 'JHN',
        bookName: 'João',
        chapter: 3,
        verse: 16,
        provider: 'bible',
        translationId: 'blivre',
        text: 'Amostra sintética de interface. Não é uma citação.',
      });
      await page.reload();
    }
    await page.getByRole('switch', { name: 'Habilitar conteúdo adicional' }).click();
    await page.getByRole('combobox', { name: 'Tipo de conteúdo' }).click();
    await page.getByRole('option', { name: 'Versículos bíblicos' }).click();
    await button('Salvar alterações').click();
    const verse = page.locator('.console-verse');
    await verse.waitFor();
    await page.waitForTimeout(3200);
    await page.waitForFunction(
      () => document.querySelectorAll('.sys-stats strong')[1]?.textContent === '1',
    );
    await page.locator('main').evaluate((node) => node.scrollTo(0, 0));
    await shot('07-acervo');
    await verse.focus();
    await page.getByRole('tooltip').waitFor();
    await shot('08-versiculo');
    await page.keyboard.press('Escape');
    await button('Gerenciar acervo').click();
    await page.locator('.sys-entry').waitFor();
    await shot('09-gerenciar');
    await page.keyboard.press('Escape');
    await page.locator('dialog').waitFor({ state: 'hidden' });
    const second = await context.newPage();
    await second.goto(origin);
    await second.locator('.console-verse').waitFor({ timeout: 10000 });
    await second.close();
    await page.evaluate(() => localStorage.setItem('deskhub_theme', 'dark'));
    await page.reload();
    await verse.waitFor();
    await button('Gerenciar acervo').waitFor();
    await shot('10-escuro');
    const h = await db.bibleHistory.findMany({ where: { userId: id } });
    assert.equal(h.length, 1);
    assert.equal(h[0].count, 1);
    await page.setViewportSize({ width: 820, height: 900 });
    await shot('11-compacto');
    assert.equal(
      await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
      true,
    );
    assert.equal(
      await page
        .locator('.sys')
        .first()
        .evaluate((e) => e.scrollWidth <= e.clientWidth + 1),
      true,
    );
    await page.setViewportSize({ width: 1440, height: 900 });
    alert = true;
    await db.bibleControl.update({
      where: { id: 1 },
      data: { stats: { bible: record({}, 'failed', 5000) } },
    });
    await page.reload();
    await page.getByText(/NOVO RECADO/).waitFor();
    await button('Gerenciar acervo').waitFor();
    assert.equal(await verse.count(), 0);
    await shot('12-aviso-falha');
    await login(normal);
    await page.reload();
    await page.getByRole('button', { name: 'Consultar acervo' }).waitFor();
    assert.equal(await button('Usuários').count(), 0);
    assert.equal(await button('Atualizar acervo').count(), 0);
    await shot('13-operador');
    assert.deepEqual(errors, []);
    console.log(
      'OK',
      browserType,
      requests.filter((s) => s.startsWith('/api/console')),
    );
  } catch (e) {
    console.error(errors, requests.slice(-12));
    throw e;
  } finally {
    await browser?.close();
    server.closeAllConnections();
    server.close();
  }
}
run().finally(() => db.$disconnect());
