const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

module.exports = async function checkEditor(page, ctrl, url, browser, chromium = true) {
  const editor = '#tratativa-textarea';
  const notes = '#anotacoes-textarea';
  const ref = fs.readFileSync(path.join(__dirname, '../../frontend/tests/reference.txt'), 'utf8');
  const raw = '**Forte** *leve* `código`  🌎\n1. Item\n- Segundo\n[Título](' + url + '/?a=1&b=2)\nfim';
  async function enter(selector, text) {
    await page.focus(selector);
    await ctrl('a');
    if (chromium) await page.keyboard.sendCharacter(text);
    else {
      await page.keyboard.type(text);
    }
  }
  if (chromium) {
    if(process.env.EDITOR_SHOTS){
      const sample=fs.readFileSync(path.join(__dirname,'../../frontend/tests/editor-preview.txt'),'utf8');
      await enter(editor,sample);
      await enter(notes,sample);
      await page.evaluate(()=>document.activeElement.blur());
      await page.screenshot({path:path.join(process.env.EDITOR_SHOTS,(process.env.BASELINE?'before':'after')+'.png')});
    }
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
  await page.waitForFunction(() => document.querySelector('#tratativa-textarea').textContent.includes('▧ Local'));
  assert.equal(await page.$('#tratativa-textarea img[src]'), null);
  await enter(notes, raw);
  await enter(editor, raw);
  await page.waitForSelector('.dh-link');
  assert.equal(await page.$eval(notes, (el) => el.querySelectorAll('span[class^=dh-]').length), 0);
  assert.equal(await page.$eval('.dh-link', (el) => el.textContent), 'Título');
  assert.equal(await page.$eval('.dh-bold', (el) => el.textContent), 'Forte');
  await page.click('.dh-link');
  const dialog = 'dialog[aria-label="Editar link"]';
  await page.waitForSelector(dialog);
  if (chromium) {
    const target = browser.waitForTarget((t) => t.url() === url + '/?a=1&b=2', { timeout: 5000 });
    await page.click(dialog + ' button:first-child');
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
  assert.equal(await page.$eval(dialog + ' button:first-child', (b) => b.disabled), true);
  await field(1, url + '/new');
  await field(0, 'Editado');
  await page.click(dialog + ' button:last-child');
  await page.waitForFunction(() => document.querySelector('.dh-link')?.textContent === 'Editado');
  await ctrl('z');
  await page.waitForFunction(() => document.querySelector('.dh-link')?.textContent === 'Título');
  await page.click('.dh-link');
  await page.waitForSelector(dialog);
  await page.click(dialog + ' button:nth-child(2)');
  await page.waitForSelector('.dh-link', { hidden: true });
  await ctrl('z');
  await page.waitForSelector('.dh-link');
  if (chromium) {
    await ctrl('a');
    await ctrl('c');
    assert.equal(await page.evaluate(() => navigator.clipboard.readText()), raw);
  }
};
