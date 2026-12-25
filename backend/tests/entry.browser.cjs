const assert = require('node:assert/strict');
const fs = require('node:fs');
const viewport = require('./viewport');
const { zipSync, strToU8 } = require('fflate');
const key = '41261212ABC34501DE35550010000000011000000016';

module.exports = async ({ p, folder, click, xml, errors, firefox }) => {
  xml = xml.replaceAll('\r\n', '\n');
  const old = !!process.env.QA_BASELINE;
  const shot = async (name) => {
    if (!['selection', 'loading'].includes(name)) {
      await p.evaluate(async () => {
        await new Promise(requestAnimationFrame);
        await Promise.allSettled(
          document
            .getAnimations()
            .filter((a) => a.effect.getTiming().iterations === 1)
            .map((a) => a.finished),
        );
      });
    }
    await p.screenshot({ path: folder + 'entry-' + name + '.png' });
  };
  const wait = (selector) => p.waitForSelector(selector, { visible: true });
  const input = '.fe form input';
  const text = '.fe textarea';
  const field = (sel, value) =>
    p.$eval(
      sel,
      (node, v) => {
        Object.getOwnPropertyDescriptor(Object.getPrototypeOf(node), 'value').set.call(node, v);
        node.dispatchEvent(new Event('input', { bubbles: true }));
      },
      value,
    );
  if (process.env.QA_ENTRY === 'bench') {
    await click(old ? 'Analisar lote' : 'Análise em lote');
    const results = [];
    await p.evaluate(() => {
      window.gaps = [];
      let previous = performance.now();
      function frame(now) {
        window.gaps.push(now - previous);
        previous = now;
        requestAnimationFrame(frame);
      }
      requestAnimationFrame(frame);
    });
    for (const n of [1, 10, 100, 500, 1000, 2000]) {
      const data = {};
      for (let i = 1; i <= n; i++) {
        const prefix = key.slice(0, 25) + String(i).padStart(9, '0') + key.slice(34, 43);
        const d =
          11 -
          ([...prefix].reverse().reduce((a, c, j) => a + (c.charCodeAt(0) - 48) * (2 + (j % 8)), 0) % 11);
        data[i + '.xml'] = strToU8(
          xml.replaceAll(key, prefix + (d >= 10 ? 0 : d)).replace('<nNF>1', '<nNF>' + i),
        );
      }
      const name = 'n' + n + '.zip';
      fs.writeFileSync(folder + name, zipSync(data));
      const target = await p.waitForSelector('input[accept^=".zip"]');
      const ready = p.waitForResponse((r) => r.url().endsWith('/workspace/confirm'), { timeout: 120000 });
      await p.evaluate(() => {
        window.gaps = [];
      });
      const start = performance.now();
      await target.uploadFile(folder + name);
      const response = await ready;
      const ms = performance.now() - start;
      await p.waitForFunction(
        (name) => document.body.innerText.includes(name) && !!document.querySelector('.nf-import-summary'),
        {},
        name,
      );
      const end = performance.now();
      assert.equal((await response.json()).documents.length, n);
      const metrics = await p.metrics();
      results.push({
        n,
        frameGap: await p.evaluate(() => Math.round(Math.max(0, ...window.gaps))),
        ms: Math.round(ms),
        render: Math.round(end - start - ms),
        total: Math.round(end - start),
        nodes: await p.evaluate(() => document.querySelectorAll('*').length),
        heapMiB: Math.round(metrics.JSHeapUsedSize / 1048576),
      });
      console.log(results.at(-1));
      fs.writeFileSync(folder + (old ? 'before' : 'after') + '.json', JSON.stringify(results));
    }
    return;
  }
  const checks = [];
  for (const [width, height] of [
    [1920, 1080],
    [1600, 900],
    [1366, 768],
    [1280, 720],
    [1024, 768],
    [768, 1024],
    [390, 844],
  ]) {
    await viewport(p, width, height);
    for (const mode of ['Leitura individual', 'Análise em lote']) {
      await click(mode);
      await wait(mode === 'Leitura individual' ? text : '.fe-batch');
      const overflow = await p.$eval('.fe-shell', (el) => el.scrollWidth - el.clientWidth);
      assert.equal(overflow, 0, mode + ' ' + width);
      checks.push([width, height, mode, overflow]);
      await shot((mode === 'Leitura individual' ? 'individual' : 'lote') + width);
    }
  }
  await viewport(p, 1434, 950);
  await click('Leitura individual');
  await p.evaluate(() => document.body.classList.add('dark'));
  await shot('dark');
  await p.evaluate(() => document.body.classList.remove('dark'));
  await shot('initial');
  if (process.env.QA_AXE) {
    await p.addScriptTag({ path: process.env.QA_AXE });
    const issues = await p.evaluate(async () =>
      (await window.axe.run('.fe-shell')).violations.map((v) => [v.id, v.nodes.map((n) => n.target)]),
    );
    console.log('axe', JSON.stringify(issues));
    fs.writeFileSync(folder + 'entry-axe.json', JSON.stringify(issues));
  }
  await field(text, '<NFe>');
  await shot('paste');
  await click('Analisar XML');
  await wait('.fe-alert');
  await shot('invalid');
  assert.equal(await p.$eval(text, (t) => t.value), '<NFe>');
  await click('Limpar');
  await p.evaluate(
    (value) =>
      Object.defineProperty(navigator, 'clipboard', {
        configurable: true,
        value: { readText: async () => value },
      }),
    xml,
  );
  await click('Colar');
  await p.waitForFunction((v) => document.querySelector('.fe textarea').value === v, {}, xml);
  await click('Analisar XML');
  await wait('.nf');
  await click('Voltar');
  await click('Limpar');
  await p.evaluate(() => Object.defineProperty(navigator, 'clipboard', { value: undefined }));
  await click('Colar');
  await wait('.fe-alert');
  await field(input, '0000123');
  await click('Decodificar chave');
  await wait('.fe form [role=alert]');
  await shot('partial');
  assert.equal(await p.$eval(input, (t) => t.value), '0000123');
  await field(input, key + '9');
  assert.equal(await p.$eval(input, (t) => t.value.length), 45);
  await field(input, key.slice(0, -1) + '3');
  await click('Decodificar chave');
  await wait('.fe form [role=alert]');
  await shot('keyerror');
  await field(input, key.match(/.{4}/g).join(' '));
  await shot('complete');
  await click('Decodificar chave');
  await p.waitForFunction(() =>
    document.body.innerText.toLowerCase().includes('chave de acesso decodificada'),
  );
  await click('Voltar');
  const drop = (type, entries) =>
    p.$eval(
      '.fe-drop',
      (el, type, entries) => {
        const dataTransfer = new DataTransfer();
        for (const [name, value] of Object.entries(entries)) dataTransfer.items.add(new File([value], name));
        el.dispatchEvent(new DragEvent(type, { dataTransfer, bubbles: true, cancelable: true }));
      },
      type,
      entries,
    );
  await p.evaluate(() => {
    const fetch = window.fetch;
    window.fetch = (...args) => {
      if (String(args[0]).endsWith('/nfe/normalize')) return Promise.reject(new TypeError('offline'));
      return fetch(...args);
    };
    window.restore = () => {
      window.fetch = fetch;
    };
  });
  await field(text, xml);
  await click('Analisar XML');
  await wait('.fe-alert');
  assert.equal(await p.$eval(text, (t) => t.value), xml);
  await click('Limpar');
  await p.evaluate(() => {
    window.restore();
    const fetch = window.fetch;
    window.submissions = 0;
    let release;
    const gate = new Promise((resolve) => {
      release = resolve;
    });
    window.release = release;
    window.fetch = async (...args) => {
      if (String(args[0]).endsWith('/nfe/normalize')) {
        window.submissions++;
        await gate;
      }
      return fetch(...args);
    };
  });
  await drop('dragover', { 'nota.xml': xml });
  await shot('drag');
  await drop('drop', { 'nota.xml': xml });
  await wait('.fe-spin');
  await drop('drop', { 'nota.xml': xml });
  await shot('loading');
  assert.equal(await p.evaluate(() => window.submissions), 1);
  await p.evaluate(() => window.release());
  await wait('.nf');
  await click('Voltar');
  await click('Análise em lote');
  await wait('.fe-batch');
  await drop('drop', { 'bad.txt': 'invalid' });
  await wait('.fe-alert');
  await drop('drop', {
    'nota.xml': xml,
    'copia.xml': xml,
    'versao.xml': xml.replace('Amostra', 'Versão B'),
    'erro.xml': 'invalid',
  });
  await wait('.fe-overview');
  await shot('selection');
  await click('Usar novo lote');
  await wait('.fe-overview');
  await shot('mixed');
  if (process.env.QA_AXE) {
    const issues = await p.evaluate(async () =>
      (await window.axe.run('.fe-overview')).violations.map((v) => [v.id, v.nodes.map((n) => n.target)]),
    );
    fs.writeFileSync(folder + 'entry-batch-axe.json', JSON.stringify(issues));
  }
  await viewport(p, 390, 844);
  await shot('batch-mobile');
  await viewport(p, 1434, 950);
  assert.deepEqual(await p.$$eval('.fe-summary strong', (ns) => ns.map((n) => n.innerText)), [
    '4',
    '3',
    '1',
    '3',
  ]);
  await click('Resolver conflitos (1)');
  await click('Usar esta versão');
  await p.waitForSelector('dialog', { hidden: true });
  await click('Voltar');
  await wait(input);
  assert.equal(await p.$eval(input, (t) => t.value), key);
  await click('Análise em lote');
  await wait('.fe-overview');
  await click('Remover lote');
  await wait('.fe-batch');
  await click('Leitura individual');
  await p.focus(input);
  await p.keyboard.press('Tab');
  assert.equal(await p.evaluate(() => document.activeElement.innerText.trim()), 'Decodificar chave');
  await p.keyboard.press('Enter');
  await p.waitForFunction(() =>
    document.body.innerText.toLowerCase().includes('chave de acesso decodificada'),
  );
  await click('Voltar');
  await p.evaluate(() => history.pushState({ ...history.state }, '', location.pathname + '#qa'));
  // A same-document history traversal emits popstate, not a page load in Firefox.
  await p.evaluate(() => {
    window.addEventListener('popstate', () => { window.entryReturned = true; }, { once: true });
    history.back();
  });
  await p.waitForFunction(() => window.entryReturned && location.hash === '');
  await wait(input);
  assert.equal(await p.$eval(input, (t) => t.value), key);
  assert.deepEqual(errors, []);
  fs.writeFileSync(folder + 'entry-checks.json', JSON.stringify(checks));
  console.log('ENTRY OK', firefox);
};
