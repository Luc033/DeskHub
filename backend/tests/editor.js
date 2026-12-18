const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

module.exports = async function checkEditor(page, ctrl, url, browser, chromium = true) {
  const editor = '#tratativa-textarea';
  const notes = '#anotacoes-textarea';
  const ref = fs.readFileSync(path.join(__dirname, '../../frontend/tests/reference.txt'), 'utf8');
  const raw =
    '**Forte** *leve* `código`  🌎\n1. Item\n- Segundo\n**[Título](' + url + '/?a=1&b=2)**\nfim';
  async function enter(selector, text) {
    await page.focus(selector);
    await ctrl('a');
    if (chromium) await page.keyboard.sendCharacter(text);
    else {
      // Digitar quebras literais sem solicitar continuação automática de lista.
      const lines = text.split('\n');
      for (const [i, line] of lines.entries()) {
        if (i) {
          await page.keyboard.down('Shift');
          await page.keyboard.press('Enter');
          await page.keyboard.up('Shift');
        }
        await page.keyboard.type(line);
      }
    }
  }
  const sample = fs.readFileSync(
    path.join(__dirname, '../../frontend/tests/editor-preview.txt'),
    'utf8',
  );
  const toggle = async (label) =>
    page.click('button[aria-label^="Mostrar"][aria-label$="— ' + label + '"]');
  const external = [];
  const observe = (req) => {
    if (req.url().startsWith('https://i.imgur.com/') || req.url().includes('/images/cog.png'))
      external.push(req.url());
  };
  page.on('request', observe);
  await enter(editor, sample);
  await enter(notes, sample);
  await page.evaluate(() => document.activeElement.blur());
  await page.waitForSelector(editor + ' .lucide-settings');
  const layout = await page.$eval(editor, (el) => {
    const style = (selector) => getComputedStyle(el.querySelector(selector));
    const h = style('.dh-editor-heading');
    const links = Array.from(el.querySelectorAll('.dh-link'), (l) => [
      getComputedStyle(l).fontWeight,
      getComputedStyle(l).fontStyle,
      getComputedStyle(l).textDecorationLine,
    ]);
    return [
      h.fontSize,
      h.fontWeight,
      h.paddingTop,
      h.paddingBottom,
      h.paddingLeft,
      style('.dh-inline-image').width,
      links,
    ];
  });
  assert.deepEqual(layout.slice(0, 6), ['14px', '700', '6px', '6px', '0px', '16px']);
  assert.equal(layout[6][0][0], '700');
  assert.equal(layout[6][1][1], 'italic');
  assert.equal(layout[6][0][2], 'underline');
  assert.equal(await page.$(notes + ' .dh-editor-heading'), null);
  if (process.env.EDITOR_SHOTS) {
    await page.screenshot({
      path: path.join(process.env.EDITOR_SHOTS, chromium ? 'after.png' : 'firefox-dark.png'),
    });
  }
  await toggle('anotações');
  await page.waitForSelector(notes + ' .dh-editor-heading');
  if (chromium) {
    const { iconRegistry } = await import(
      '../../frontend/src/features/attendances/editor/images/iconRegistry.js'
    );
    const icons = [...iconRegistry, ['https://unknown.invalid/image.png', { label: 'Desconhecida' }]];
    const catalog = (entries) =>
      entries.map(([key, { label }]) => '![' + label + '](' + key + ')  ' + label).join('\n') + '\n';
    await enter(editor, catalog(icons.slice(0, 11)));
    await enter(notes, catalog(icons.slice(11)));
    await page.evaluate(() => document.activeElement.blur());
    await page.waitForFunction(
      () => document.querySelectorAll('.dh-inline-image .lucide').length === 21,
    );
    assert.equal(await page.$$('.dh-inline-image img').then((all) => all.length), 0);
    assert.equal(
      await page.$$eval('.dh-inline-image .lucide', (icons) =>
        icons.every((i) => {
          const drawing = i.getBoundingClientRect();
          const size = i.ownerSVGElement.getBoundingClientRect();
          const line = i.closest('.cm-line');
          const lineHeight = parseFloat(getComputedStyle(line).lineHeight);
          return (
            i.getAttribute('fill') === 'currentColor' &&
            size.width === 16 &&
            size.height === 16 &&
            drawing.width <= 16 &&
            drawing.height <= 16 &&
            Math.abs(line.getBoundingClientRect().height - lineHeight) < 1
          );
        }),
      ),
      true,
    );
    if (process.env.EDITOR_SHOTS) {
      for (const dark of [true, false]) {
        await page.evaluate((dark) => document.documentElement.classList.toggle('dark', dark), dark);
        await page.evaluate(() =>
          Promise.all(
            document
              .getAnimations()
              .filter((a) => a.effect.getTiming().iterations !== Infinity)
              .map((a) => a.finished.catch(() => {})),
          ),
        );
        await page.screenshot({
          path: path.join(process.env.EDITOR_SHOTS, dark ? 'icons-dark.png' : 'icons-light.png'),
        });
      }
    }
    await enter(editor, sample);
    await enter(notes, sample);
  }
  await page.focus(editor);
  await ctrl('Home');
  await page.waitForFunction(() =>
    document.querySelector('.dh-editor-heading').textContent.startsWith('### '),
  );
  await page.keyboard.press('ArrowRight');
  await page.keyboard.down('Shift');
  await ctrl('End');
  await page.keyboard.up('Shift');
  await toggle('tratativa');
  assert.equal(await page.$(editor + ' .dh-editor-heading'), null);
  assert.equal(await page.evaluate(() => document.activeElement.id), 'tratativa-textarea');
  if (chromium) {
    await ctrl('c');
    assert.equal(await page.evaluate(() => navigator.clipboard.readText()), sample.slice(1));
  }
  await toggle('tratativa');
  await toggle('anotações');
  await ctrl('a');
  await page.evaluate(() =>
    document.addEventListener(
      'copy',
      (e) => {
        window.copiedMarkdown = e.clipboardData.getData('text/plain');
      },
      { once: true },
    ),
  );
  await ctrl('c');
  assert.equal(await page.evaluate(() => window.copiedMarkdown), sample);
  if (chromium) assert.equal(await page.evaluate(() => navigator.clipboard.readText()), sample);
  await ctrl('Home');
  await page.keyboard.press('ArrowRight');
  await page.keyboard.type('X');
  await toggle('tratativa');
  await ctrl('z');
  await page.waitForFunction(() =>
    document.querySelector('#tratativa-textarea .cm-line').textContent.startsWith('### '),
  );
  await toggle('tratativa');
  await ctrl('y');
  await page.waitForFunction(() =>
    document.querySelector('#tratativa-textarea .cm-line').textContent.startsWith('#X## '),
  );
  await ctrl('z');
  assert.deepEqual(external, []);
  page.off('request', observe);
  await enter(editor, '![X](javascript:alert(1))\nfim');
  await page.waitForSelector(editor + ' .lucide-image');
  await ctrl('Home');
  await page.keyboard.press('ArrowRight');
  await page.waitForFunction(() =>
    document.querySelector('#tratativa-textarea').textContent.includes('![X]'),
  );
  await page.keyboard.press('Delete');
  await ctrl('z');
  await page.keyboard.press('Backspace');
  await ctrl('z');
  if (chromium) {
    await ctrl('a');
    await ctrl('x');
    assert.equal(
      await page.evaluate(() => navigator.clipboard.readText()),
      '![X](javascript:alert(1))\nfim',
    );
    await ctrl('v');
    await page.waitForSelector(editor + ' .lucide-image');
    const long = sample.repeat(160);
    await enter(editor, long);
    await ctrl('End');
    await page.waitForFunction(
      () => document.querySelector('#tratativa-textarea').parentElement.scrollTop > 500,
    );
    const scroll = () => page.$eval(editor, (el) => el.parentElement.scrollTop);
    const before = await scroll();
    await toggle('tratativa');
    await toggle('tratativa');
    await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
    assert.ok(Math.abs((await scroll()) - before) < 100);
    const times = [];
    for (let i = 0; i < 15; i++) {
      const t = performance.now();
      await page.keyboard.type('x');
      times.push(Math.round(performance.now() - t));
    }
    times.sort((a, b) => a - b);
    console.log('Edição Chromium, UTF-16, mediana e máximo em ms', long.length, times[7], times.at(-1));
    await ctrl('a');
    await ctrl('c');
    assert.equal(
      (await page.evaluate(() => navigator.clipboard.readText())) === long + 'x'.repeat(15),
      true,
    );
  }
  if (chromium) {
    await enter(editor, ref);
    await page.waitForSelector('.dh-bold');
    await ctrl('a');
    await ctrl('c');
    assert.equal(await page.evaluate(() => navigator.clipboard.readText()), ref);
    await ctrl('Home');
    await page.keyboard.down('Shift');
    await page.keyboard.press('ArrowRight');
    await page.keyboard.up('Shift');
    await ctrl('c');
    assert.equal(await page.evaluate(() => navigator.clipboard.readText()), ref[0]);
  }
  await enter(editor, '![Local](images/cog.png)\nfim');
  await page.waitForSelector('#tratativa-textarea .dh-inline-image[aria-label=Local] .lucide-settings');
  assert.equal(await page.$('#tratativa-textarea img[src]'), null);
  await enter(notes, raw);
  await enter(editor, raw);
  await page.waitForSelector('.dh-link');
  assert.equal(await page.$eval(notes, (el) => el.querySelectorAll('span[class^=dh-]').length), 0);
  assert.equal(await page.$eval('.dh-link', (el) => el.textContent), 'Título');
  assert.equal(await page.$eval('.dh-bold', (el) => el.textContent), 'Forte');
  await page.click('.dh-link');
  const dialog = 'dialog[aria-label="Editar hiperlink"]';
  await page.waitForSelector(dialog);
  if (chromium) {
    const target = browser.waitForTarget((t) => t.url() === url + '/?a=1&b=2', { timeout: 5000 });
    await page.click(dialog + ' footer button:first-child');
    const tab = await (await target).page();
    assert.equal(await tab.evaluate(() => window.opener), null);
    await tab.close();
    await page.bringToFront();
  }
  async function field(i, value) {
    await page.evaluate(
      (i, value) => {
        const el = document.querySelectorAll('dialog input')[i];
        Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(el, value);
        el.dispatchEvent(new Event('input', { bubbles: true }));
      },
      i,
      value,
    );
  }
  await field(1, 'javascript:alert(1)');
  assert.equal(await page.$eval(dialog + ' footer button:first-child', (b) => b.disabled), true);
  await field(1, url + '/new');
  await field(0, 'Editado');
  await page.click(dialog + ' footer button:last-child');
  await page.waitForFunction(() => document.querySelector('.dh-link')?.textContent === 'Editado');
  await ctrl('z');
  await page.waitForFunction(() => document.querySelector('.dh-link')?.textContent === 'Título');
  await page.click('.dh-link');
  await page.waitForSelector(dialog);
  await page.click(dialog + ' footer button:nth-child(2)');
  await page.waitForSelector('.dh-link', { hidden: true });
  assert.ok(await page.$$eval('.dh-bold', (els) => els.some((e) => e.textContent.includes('Título'))));
  await ctrl('z');
  await page.waitForSelector('.dh-link');
  if (chromium) {
    await ctrl('a');
    await ctrl('c');
    assert.equal(await page.evaluate(() => navigator.clipboard.readText()), raw);
  }
};
