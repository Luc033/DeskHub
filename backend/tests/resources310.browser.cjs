// Run on a fresh disposable DB after building the client. Real public lookup is opt-in.
const assert = require('node:assert/strict');
const { randomUUID } = require('node:crypto');
const { once } = require('node:events');
const fs = require('node:fs');
const express = require('express');
const url = new URL(process.env.DATABASE_URL);
assert.equal(url.hostname, '127.0.0.1');
assert.equal(url.host, '127.0.0.1:55431');
assert.equal(url.pathname, '/console390_test');
process.env.JWT_SECRET = randomUUID();
const db = require('../src/lib/prisma');
const { issue } = require('../src/lib/sessions');
const { record, store } = require('../src/services/bible/acquisition');
const firefox = process.argv.includes('--firefox');
const browserType = firefox ? 'firefox' : 'chromium';
const out = '../report/310/' + browserType;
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
  await db.message.create({
    data: {
      userId: id,
      title: 'Rejeição demonstrativa',
      topic: 'Fiscal',
      command: 'teste',
      content: 'Mensagem de exemplo',
    },
  });
  const app = express()
    .use(express.json())
    .use(express.static(process.env.QA_BUILD || '../frontend/dist'));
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
    page.setDefaultTimeout(8000);
    const button = (name) => page.getByRole('button', { name, exact: true });
    const shot = async (name) => {
      await page.waitForTimeout(380);
      await page.screenshot({ path: out + '/' + name + '.png' });
      console.log(name);
    };
    page.on('dialog', () => {
      throw new Error('Diálogo nativo');
    });
    const settings = origin + '/?sistema=';
    if (firefox) await page.addInitScript(() => localStorage.setItem('deskhub_theme', 'dark'));
    await page.goto(settings + 'geral');
    await page.getByText('Portabilidade de dados').waitFor();
    assert.equal(requests.includes('/api/users'), false);
    assert.equal(requests.includes('/api/settings/ai'), false);
    await shot('01-geral');
    const dialog = page.locator('dialog[open]').last();
    const press = async (name) => dialog.getByRole('button', { name, exact: true }).click();
    const next = () => press('Continuar');
    const close = async () => {
      await page.keyboard.press('Escape');
      await page.locator('dialog[open]').waitFor({ state: 'hidden' });
    };
    const pick = async () => dialog.getByRole('checkbox').first().check();
    page.on('response', (r) => {
      if (r.status() >= 400 && r.url().includes('/resources/')) console.log(r.status(), r.url());
    });
    await button('Exportar recursos').click();
    await pick();
    await shot('02-exportar');
    await next();
    await shot('03-formatos');
    await next();
    const download = page.waitForEvent('download');
    await press('Exportar arquivo');
    const path = await (await download).path();
    await close();
    await button('Importar recursos').click();
    await page
      .locator('input[type=file]')
      .last()
      .setInputFiles({
        name: 'teste.json',
        mimeType: 'application/json',
        buffer: fs.readFileSync(path),
      });
    await shot('04-importar');
    await next();
    await dialog.getByText('Validação concluída.', { exact: false }).waitFor();
    await next();
    await shot('05-conflitos');
    await next();
    await press('Importar');
    await dialog.getByText(/Ignorar \(1\)/).waitFor();
    await close();
    await button('Importar recursos').click();
    await dialog.locator('input[type=file]').setInputFiles({
      name: 'invalido.json',
      mimeType: 'application/json',
      buffer: Buffer.from('{'),
    });
    await next();
    await dialog.getByText(/Importação bloqueada/).waitFor();
    assert.ok(await dialog.getByRole('button', { name: 'Continuar' }).isDisabled());
    await close();
    await button('Criar pacote').click();
    await shot('06-criar');
    await next();
    await pick();
    await next();
    await press('Salvar pacote');
    await dialog.getByText(/Operação concluída/).waitFor();
    await close();
    await button('Gerenciar pacotes').click();
    await dialog.locator('.resource-item').first().waitFor();
    await shot('07-gerenciar');
    await close();
    await button('Importar pacote').click();
    await shot('08-pacote');
    await close();
    await button('Publicar recurso').click();
    await next();
    await pick();
    await next();
    await shot('09-publicar');
    await next();
    await press('Publicar');
    await dialog.getByText(/Operação concluída/).waitFor();
    await close();
    await button('Explorar biblioteca').click();
    await dialog.locator('.resource-item').first().waitFor();
    await shot('10-explorar');
    await dialog.locator('.resource-item').first().click();
    await shot('11-detalhes');
    await close();
    await button('Gerenciar publicações').click();
    await shot('12-publicacoes');
    await close();
    await button('Console inferior').click();
    await button('Parâmetros avançados').waitFor();
    await shot('13-console');
    await button('Parâmetros avançados').click();
    await shot('14-avancado');
    for (const name of ['Recuperação de falhas', 'Estratégia de expansão']) {
      const group = dialog.getByRole('button', { name });
      await group.click();
      assert.equal(await group.getAttribute('aria-expanded'), 'true');
      await group.press('Enter');
      assert.equal(await group.getAttribute('aria-expanded'), 'false');
    }
    await close();
    await button('Segurança e infraestrutura').click();
    await page.locator('.host-cards').waitFor();
    await shot('15-diagnostico');
    await page.locator('.host-view').scrollIntoViewIfNeeded();
    await shot('16-host');
    const monitor = page.getByRole('button', { name: 'Monitoramento do host' });
    await monitor.click();
    await page.locator('.host-cards').waitFor({ state: 'hidden' });
    await monitor.press('Enter');
    await page.locator('.host-cards').waitFor();
    await page.locator('.host-cards button').first().click();
    await shot('17-metrica');
    await close();
    await page.setViewportSize({ width: 1100, height: 780 });
    for (let i = 0; i < 6; i++) {
      await page.locator('.settings-nav-item').nth(i).click();
      await page.locator('.settings-nav-item[aria-current]').waitFor();
      await shot('18-menu-' + i);
    }
    // Área útil equivalente a um monitor de 1440 × 900 em diferentes níveis de zoom.
    for (const zoom of [0.8, 1, 1.25, 1.5]) {
      await page.setViewportSize({
        width: Math.round(1440 / zoom),
        height: Math.round(900 / zoom),
      });
      await button('Exportar recursos').click();
      await dialog.getByRole('checkbox').first().waitFor();
      await page.keyboard.press('Tab');
      assert.ok(
        await dialog.evaluate(
          (d) => d.contains(document.activeElement) && d.scrollWidth <= d.clientWidth + 1,
        ),
      );
      await close();
    }
    assert.deepEqual(errors, []);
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
