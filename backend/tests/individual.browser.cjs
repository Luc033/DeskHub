const fs = require('node:fs');
const assert = require('node:assert/strict');
const viewport = require('./viewport');
const models = require('./models311.cjs');
module.exports = async ({ p, folder, click, xml, errors }) => {
  const baseline = !!process.env.QA_BASELINE;
  folder += 'reader/' + (baseline ? 'old/' : '');
  fs.mkdirSync(folder, { recursive: true });
  const evidence = [],
    metrics = [],
    audits = [];
  const wait = (s) => p.waitForSelector(s, { visible: true });
  const shot = async (name) => {
    await p.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
    await p.screenshot({ path: folder + name + '.png' });
    evidence.push(name);
  };
  const axe = async (name) => {
    if (!process.env.QA_AXE) return;
    if (!(await p.evaluate(() => !!window.axe))) await p.addScriptTag({ path: process.env.QA_AXE });
    const result = await p.evaluate(async () =>
      (await window.axe.run('.fx')).violations.map((v) => [v.id, v.nodes.slice(0, 2).map((n) => n.target)]),
    );
    audits.push([name, result]);
    fs.writeFileSync(folder + 'axe.json', JSON.stringify(audits));
  };
  const open = async (n) => {
    const sample = models
      .invoice(xml)
      .replace('</ide>', '<natOp>Venda de mercadoria</natOp><serie>1</serie><tpNF>1</tpNF></ide>')
      .replace(
        '</infNFe>',
        '<transp><modFrete>9</modFrete><vol><qVol>1</qVol></vol><vol><qVol>2</qVol></vol></transp><infAdic><infCpl>Amostra sintética</infCpl></infAdic></infNFe>',
      )
      .replace('<det nItem="1">', '<det nItem="1">')
      .replace('<xProd>Amostra', '<cProd>CAM-001</cProd><xProd>Camiseta básica')
      .replace('<qCom>', '<uCom>UN</uCom><qCom>')
      .replace(
        '<ICMS00><CST>00</CST>',
        '<ICMS51><orig>0</orig><CST>51</CST><modBC>3</modBC><vBC>1.25</vBC><pRedBC>0.00</pRedBC><pICMS>18.00</pICMS><vICMSOp>0.23</vICMSOp><pDif>12.00</pDif><vICMSDif>0.03</vICMSDif>',
      )
      .replace('</ICMS00>', '</ICMS51>')
      .replace(
        '<gIBSUF>',
        '<gIBSUF><pIBSUF>0.1000</pIBSUF><gRed><pRedAliq>60.00</pRedAliq><pAliqEfet>0.0400</pAliqEfet></gRed>',
      );
    const source = sample.replace(/<det nItem="1">[\s\S]*?<\/det>/, (block) =>
      Array.from({ length: n }, (_, j) => {
        let out = block
          .replace('nItem="1"', 'nItem="' + (j + 1) + '"')
          .replace('Camiseta básica', 'Camiseta básica ' + (j + 1))
          .replace('CAM-001', 'CAM-' + (1001 + j));
        if (j === 1)
          out = out.replace(
            /<ICMS51>.*?<\/ICMS51>/,
            '<ICMS10><CST>10</CST><vBCST>120.00</vBCST><pICMSST>18.00</pICMSST><vICMSST>21.60</vICMSST><vFCPST>1.00</vFCPST></ICMS10>',
          );
        if (j === 2)
          out = out.replace(
            /<ICMS51>.*?<\/ICMS51>/,
            '<ICMS02><CST>02</CST><qBCMono>2.0000</qBCMono><adRemICMS>1.20</adRemICMS><vICMSMono>2.40</vICMSMono></ICMS02>',
          );
        if (j === 3)
          out = out.replace(
            /<ICMS>.*?<\/ICMS>/,
            '<IPI><IPITrib><CST>50</CST><qUnid>2</qUnid><vUnid>0.1234</vUnid><vIPI>0.25</vIPI></IPITrib></IPI><II><vII>0.00</vII></II><ICMSUFDest><vICMSUFDest>1.00</vICMSUFDest></ICMSUFDest>',
          );
        if (j === 4)
          out = out
            .replace('</imposto>', '<ISSQN><vISSQN>1.25</vISSQN></ISSQN></imposto>')
            .replace(
              '</det>',
              '<infAdProd>Teste &amp; amostra</infAdProd><extraSintetico>Somente XML</extraSintetico></det>',
            );
        return out;
      }).join(''),
    );
    const file = folder + 'demo.xml';
    fs.writeFileSync(file, source);
    const fileInput = await p.waitForSelector('input[accept=".xml"]');
    const start = performance.now();
    await fileInput.uploadFile(file);
    await wait('nav[aria-label="Leitor de NF-e"]');
    const opened = performance.now();
    if (n === 150 && !baseline) {
      await shot('01-visao');
      await axe('visao');
    }
    const t = performance.now();
    await click(baseline ? 'Detalhamento dos Itens' : 'Itens (' + n + ')');
    await wait(baseline ? '.nf table' : '.fx-products button');
    metrics.push({
      n,
      load: Math.round(opened - start),
      items: Math.round(performance.now() - t),
      nodes: await p.evaluate(() => document.querySelectorAll('*').length),
    });
    fs.writeFileSync(folder + 'metrics.json', JSON.stringify(metrics));
    if (!baseline) {
      if (n <= 200) assert.equal(await p.$$eval('.fx-products button', (b) => b.length), n);
      else {
        await p.focus('.fx-products');
        await p.keyboard.press('End');
        await p.waitForFunction(
          (n) =>
            document.querySelector('.fx-products button[aria-pressed=true] span')?.innerText === String(n),
          {},
          n,
        );
        assert.ok((await p.$$eval('.fx-products button', (b) => b.length)) < 100);
      }
    }
  };
  for (const n of [3, 30, 500, 150]) {
    await open(n);
    if (n !== 150) await click('Voltar');
  }
  if (baseline) return;
  const group = async (name) =>
    p.$eval('.fx-menu', (el, n) => [...el.children].find((b) => b.innerText.trim() === n).click(), name);
  const item = async (i) => p.click('.fx-products button:nth-child(' + i + ')');
  const level = async (n) => p.select('.fx header select', String(n));
  await shot('02-inspetor');
  await item(110);
  await shot('03-lista');
  await group('Outros');
  await shot('04-menu');
  await group('ICMS');
  await level(2);
  await shot('05-detalhes');
  await viewport(p, 1280, 720);
  const measurements = await p.evaluate(() => {
    const boxes = ['.fx-products', '.fx-menu', '.fx-body'].map((k) => document.querySelector(k));
    return boxes.map((b, i) => {
      const before = boxes.map((x) => x.scrollTop);
      b.scrollTop = b.scrollTop ? 0 : 80;
      const after = boxes.map((x) => x.scrollTop);
      return {
        before,
        after,
        ok: before[i] !== after[i] && before.every((x, j) => j === i || after[j] === x),
      };
    });
  });
  fs.writeFileSync(folder + 'scroll.json', JSON.stringify(measurements));
  assert.ok(
    measurements.every((m) => m.ok),
    JSON.stringify(measurements),
  );
  await p.focus('.fx-divider');
  await p.keyboard.press('ArrowRight');
  await p.waitForSelector('.fx-divider[aria-valuenow="37"]');
  await p.keyboard.press('Home');
  await p.click('[aria-label="Ampliar inspetor"]');
  await shot('06-ampliado');
  await p.click('[aria-label="Restaurar inspetor"]');
  await level(0);
  await item(1);
  await shot('07-icms');
  await item(2);
  await group('ICMS-ST');
  await shot('08-st');
  await p.click('[aria-label="Próximo item"]');
  assert.ok(await p.$eval('.fx-body', (e) => e.innerText.includes('Grupo ausente')));
  await group('IBS e CBS');
  await shot('09-ibs');
  await item(1);
  await group('ICMS');
  await shot('10-diferimento');
  await item(3);
  await shot('11-monofasia');
  await item(4);
  await group('IPI');
  await shot('12-quantidade');
  await item(1);
  await group('ICMS');
  await shot('13-essencial');
  await level(1);
  await shot('14-completo');
  await level(2);
  await shot('15-tecnico');
  await level(0);
  await axe('inspetor');
  await click('Comparação tributária');
  await shot('16-comercial');
  await p.evaluate(() => {
    const create = URL.createObjectURL;
    URL.createObjectURL = function (blob) {
      if (blob.type.startsWith('text/csv')) window.csv = blob.text();
      return create.call(this, blob);
    };
  });
  await click('Exportar CSV');
  const csv = await p.evaluate(() => window.csv);
  assert.equal(csv.split('\r\n').length, 151);
  assert.ok(csv.includes('CAM-1150'));
  await p.evaluate(() => {
    delete window.csv;
  });

  await click('ICMS');
  await shot('17-comparacao');
  await p.$eval('.fx-compare', (el) => {
    el.scrollTop = 700;
  });
  await p.waitForFunction(() => document.querySelector('.fx-compare').scrollTop > 600);
  await click('Inspetor fiscal');
  await click('Comparação tributária');
  assert.ok(await p.$eval('.fx-compare', (el) => el.scrollTop > 600));
  await p.$eval('.fx-compare', (el) => {
    el.scrollTop = 0;
  });
  await axe('comparacao');
  await click('IBS e CBS');
  await shot('18-comparacao-ibs');
  const profiles = await p.$$eval('.fx-work>.fx-band button', (nodes) => nodes.map((n) => n.innerText));
  for (const [i, k] of profiles.entries()) {
    await click(k);
    await shot('19-perfil-' + i);
  }
  await click('ICMS');
  await click('Colunas');
  await shot('20-colunas');
  await p.click('.fx-options [aria-label^=Descer]');
  await p.focus('.fx-compare input[type=range]');
  await p.keyboard.press('ArrowRight');
  await click('Restaurar padrão');
  await click('Colunas');
  await p.click('.fx-compare tbody td button');
  await wait('.fx-hit');
  await click('Comparação tributária');
  await click('Agrupamentos');
  await shot('21-grupos');
  await p.click('.fx-work > .fx-compare tbody th button');
  await wait('.fx-compare thead button');
  await click('Tributos e totais');
  await shot('22-totais');
  await click('Logística e financeiro');
  await shot('23-logistica');
  await click('Conferências');
  await shot('24-conferencias');
  await wait('.fx-search input:enabled');
  await p.type('.fx-search input', 'CAM-1100');
  await wait('.fx-results button');
  await shot('25-pesquisa');
  await p.keyboard.press('Enter');
  await wait('.fx-hit');
  await click('XML');
  await shot('26-xml');
  await p.evaluate(() => document.body.classList.add('dark'));
  await click('Itens (150)');
  await group('IBS e CBS');
  await shot('27-escuro');
  await p.evaluate(() => document.body.classList.remove('dark'));
  for (const [w, h] of [
    [1920, 1080],
    [1600, 900],
    [1366, 768],
    [1280, 720],
    [1024, 768],
    [768, 1024],
    [390, 844],
  ]) {
    await viewport(p, w, h);
    await shot('28-tela-' + w);
    assert.ok(await p.$eval('.fx', (el) => el.scrollWidth <= el.clientWidth + 1));
  }
  await p.click('.fx-mobile');
  await shot('29-celular');
  assert.deepEqual(errors, []);
  for (const [name, violations] of audits) assert.deepEqual(violations, [], name);
  fs.writeFileSync(folder + 'evidence.json', JSON.stringify(evidence));
  console.log('READER OK', folder, metrics);
};
