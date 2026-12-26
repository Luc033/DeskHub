const fs = require('node:fs');
const models = require('./models311.cjs');
module.exports = async ({ p, folder, xml, firefox }) => {
  const version = process.env.PERF,
    old = version === 'old';
  const out = folder + 'perf-' + version + '.jsonl';
  if (!process.env.EXTRA && !process.env.APPEND) fs.writeFileSync(out, '');
  const sampleOf = (n, simple) => {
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

    return simple ? source.replace(/<imposto>[\s\S]*?<\/imposto>/g, '') : source;
  };
  const nodes = s => (s.match(/<[a-zA-Z]/g)||[]).length
  const max = process.env.BOUNDARY ? Math.floor((160000-nodes(sampleOf(6)))/(nodes(sampleOf(7))-nodes(sampleOf(6))))+6 : 0
  for (const [n, count, simple] of max ? [[max,0,'boundary']] : process.env.EXTRA
    ? [
        [3, 2],
        [30, 2],
        [150, 2],
        [1000, 2],
        [500, 2, true],
        [1000, 1, 'max'],
      ]
    : [[500, Number(process.env.REPS || 15)]]) {
    let source = sampleOf(n, simple === true);
    if(simple==='boundary'){
      source=source.replace('</infAdic>', '<obsCont/>'.repeat(160000-nodes(source))+'</infAdic>')
      if(nodes(source)!==160000)throw Error('unexpected node count')
    }
    if (simple === 'max'||simple==='boundary')
      source = source.replace(
        '</infCpl>',
        '<!--' + 'x'.repeat(5242879 - 7 - Buffer.byteLength(source)) + '--></infCpl>',
      );
    await p.waitForSelector('input[accept=".xml"]');
    await p.evaluate((s) => {
      window.fixture = new File([s], 'sample.xml', { type: 'text/xml' });
    }, source);
    for (let i = 0; i <= count; i++) {
      const result = await p.evaluate(async (old) => {
        const now = () => performance.now(),
          raf = () => new Promise((r) => requestAnimationFrame(r)),
          $ = (s) => document.querySelector(s);
        const wait = async (fn) => {
          const t = now();
          while (!fn()) {
            if (now() - t > 30000) throw Error(document.body.innerText.slice(-250));
            await raf();
          }
        };
        const btn = (t) =>
          Array.from(document.querySelectorAll('button')).find(
            (b) => b.textContent.trim().startsWith(t) && b.offsetWidth,
          );
        const m = (window.measure = {}),
          tasks = [];
        if (!window.wired) {
          window.wired = true;
          const WorkerCtor = window.Worker;
          window.Worker = class extends WorkerCtor {
            constructor(...args) {
              const init = now();
              super(...args);
              const result = (window.readerPerf = { post: 0, blocks: 0 });
              this.addEventListener('message', ({ data }) => {
                if (data.type === 'ready') {
                  result.ready = now();
                  result.duration = result.ready - init;
                }
                if (data.type === 'probe') result.startup = now() - init;
              });
              super.postMessage({ type: 'probe', session: -1, request: -1, query: 'x' });
            }
            postMessage(...args) {
              const t = now();
              super.postMessage(...args);
              if (args[0].type === 'append') {
                readerPerf.post += now() - t;
                readerPerf.blocks++;
              }
            }
          };
          for (const [obj, key, metric] of [
            [Blob.prototype, 'text', 'file'],
            [Response.prototype, 'text', 'receive'],
            [window, 'fetch', 'http'],
          ]) {
            const orig = obj[key];
            obj[key] = async function (...args) {
              const start = now(),
                r = await orig.apply(this, args);
              if (key !== 'fetch' || r.url.includes('/normalize')) {
                measure[metric] = now() - start;
                if (key === 'fetch') measure.status = r.status;
                if (key === 'text' && metric === 'receive') measure.bytes = r.length;
              }
              return r;
            };
          }
          const parse = JSON.parse;
          JSON.parse = function (s, ...args) {
            const a = now(),
              r = parse.call(this, s, ...args);
            if (r?.nfe) {
              measure.json = now() - a;
              measure.parsed = now();
            }
            return r;
          };
        }
        const obs = PerformanceObserver.supportedEntryTypes.includes('longtask')
          ? new PerformanceObserver((l) => tasks.push(...l.getEntries().map((e) => e.duration)))
          : null;
        obs?.observe({ entryTypes: ['longtask'] });
        const dt = new DataTransfer();
        dt.items.add(fixture);
        const input = $('input[accept=".xml"]');
        input.files = dt.files;
        const start = now();
        input.dispatchEvent(new Event('change', { bubbles: true }));
        await wait(() => $('nav[aria-label="Leitor de NF-e"]') || m.status >= 400);
        if (m.status >= 400) {
          obs?.disconnect();
          return m;
        }
        m.open = now() - start;
        m.render = now() - m.parsed;
        delete m.parsed;
        await raf();
        m.usable = now() - start;
        let t = now();
        btn(old ? 'Detalhamento dos Itens' : 'Itens (').click();
        await wait(() => $(old ? '.nf table' : '.fx-products button'));
        m.items = now() - t;
        m.nodes = document.querySelectorAll('*').length;
        if (!old) {
          t = now();
          $('.fx-products button:nth-child(2)')?.click();
          await raf();
          m.swap = now() - t;
          t = now();
          btn('ICMS')?.click();
          await raf();
          m.group = now() - t;
          await wait(() => $('.fx-search input') && !$('.fx-search input').disabled);
          m.index = window.readerPerf?.ready - start;
          m.available = now() - start;
          const type = (el, v) => {
            Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(el, v);
            el.dispatchEvent(new Event('input', { bubbles: true }));
          };
          t = now();
          type($('.fx-search input'), 'CAM-1001');
          await wait(() => $('.fx-results button'));
          m.search = now() - t;
          type($('.fx-search input'), '');
          t = now();
          type($('input[aria-label="Pesquisar itens"]'), 'CAM-1001');
          await wait(() => !$('.fx-products button:nth-child(2)'));
          m.filter = now() - t;
        }
        await raf();
        obs?.disconnect();
        m.long = obs ? tasks : null;
        m.heap = performance.memory?.usedJSHeapSize;
        m.details = window.readerPerf;
        window.readerPerf = null;
        btn('Voltar').click();
        await wait(() => $('input[accept=".xml"]'));
        return m;
      }, old);
      if (i === 0 && n === 500 && !simple) fs.writeFileSync(folder + 'stress.xml', source);
      const row = {
        n,
        variant: simple || 'complex',
        i,
        xml: Buffer.byteLength(source),
        ...result,
        ...global.perfTiming,
      };
      fs.appendFileSync(out, JSON.stringify(row) + '\n');
      if (!i || i === count) console.log(out, n, i, row.status, row.open);
      if (result.status >= 400) throw Error('API ' + result.status);
    }
  }
};
