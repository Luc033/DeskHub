import { createElement } from 'react';
import { useContext, useEffect, useState } from 'react';
import { Wallet, ReceiptText, Landmark, Map, Receipt, Building2, FileText, Calculator } from 'lucide-react';
import { Section, Fields, Metric, Compare } from '../components/Fiscal';
import { Mode, display, labels, at } from '../components/values';
export function Reform({ data, item = false }) {
  const regular = item ? data.gIBSCBS : data;
  const ibs = item ? regular : regular?.gIBS;
  const parts = [ibs?.gIBSUF, ibs?.gIBSMun, regular?.gCBS];
  const path = item ? 'infNFe/det/imposto/IBSCBS' : 'infNFe/total/IBSCBSTot';
  const rows = item
    ? [
        ['Alíquota nominal', 'pIBSUF pIBSMun pCBS'],
        ['Redução da alíquota', 'gRed/pRedAliq'],
        ['Alíquota efetiva', 'gRed/pAliqEfet'],
        ['Percentual de diferimento', 'gDif/pDif'],
        ['Valor diferido', 'gDif/vDif'],
        ['Percentual de devolução', 'gDevTrib/pDevTrib'],
        ['Valor devolvido', 'gDevTrib/vDevTrib'],
      ]
    : [
        ['Diferimento', 'vDif'],
        ['Devolução de tributos', 'vDevTrib'],
      ];
  return (
    <>
      {item && <Fields data={data} path={path} only="CST cClassTrib indDoacao cAtivSN" />}
      {regular && (
        <>
          <h4>Base de cálculo do IBS e CBS</h4>
          {display('vBC', item ? regular.vBC : regular.vBCIBSCBS)}
          <div className="nf-metrics my-3">
            {[
              ['vIBSUF', parts[0]],
              ['vIBSMun', parts[1]],
              ['vIBS', ibs],
              ['vCBS', parts[2]],
            ].map(([k, o], i) => (
              <Metric key={k} active={i > 1} title={labels[k]} value={display(k, o?.[k])} />
            ))}
          </div>
          <Compare
            columns={['Informação', 'IBS estadual', 'IBS municipal', 'CBS']}
            rows={[...rows, ['Valor destacado', 'vIBSUF vIBSMun vCBS']].map(([l, keys]) => [
              l,
              ...parts.map((x, i) => {
                const k = keys.split(' ')[i] || keys;
                return display(k.split('/').at(-1), at(x, k));
              }),
            ])}
          />
        </>
      )}
      {!item && (
        <Compare
          columns={['Créditos presumidos', 'IBS', 'CBS']}
          rows={['vCredPres', 'vCredPresCondSus'].map((k) => [
            k,
            display(k, ibs?.[k]),
            display(k, parts[2]?.[k]),
          ])}
        />
      )}
      {data.gTribSN && (
        <Compare
          columns={['Simples Nacional', 'IBS', 'CBS']}
          rows={['p', 'v'].map((k) => [
            k === 'p' ? 'Alíquota efetiva' : 'Valor',
            ...['IBS', 'CBS'].map((t) => {
              const o = data.gTribSN['g' + t + 'SN'] || data.gTribSN;
              const key = Object.keys(o).find((x) => x.startsWith(k) && x.includes(t));
              return display(key, o[key]);
            }),
          ])}
        />
      )}
      {item ? (
        <Fields data={data} path={path} skip="CST cClassTrib indDoacao cAtivSN" />
      ) : (
        <Fields data={data} path={path} skip="vBCIBSCBS gIBS gCBS gTribSN" />
      )}
    </>
  );
}
export default function Totals({ info }) {
  const full = useContext(Mode),
    t = info.total || {},
    c = t.ICMSTot || {},
    r = t.retTrib,
    summary = { vNF: c.vNF, vNFTot: t.vNFTot, vProdLiqTot: t.vProdLiqTot, vTotTrib: c.vTotTrib };
  const [current, set] = useState('composition');
  const panels = [
    [
      'composition',
      'Composição da operação',
      ReceiptText,
      { ...c, vServ: t.ISSQNtot?.vServ },
      'vProd vServ vFrete vSeg vOutro vDesc vIPI vIPIDevol vII vST vFCPST vICMSDeson',
    ],
    [
      'icms',
      'ICMS e substituição tributária',
      Landmark,
      c,
      'vBC vICMS vBCST vST vICMSDeson qBCMono vICMSMono qBCMonoReten vICMSMonoReten qBCMonoRet vICMSMonoRet',
    ],
    ['difal', 'DIFAL e FCP', Map, c, 'vICMSUFDest vICMSUFRemet vFCPUFDest vFCP vFCPST vFCPSTRet'],
    ['fed', 'Tributos federais', Receipt, c, 'vIPI vIPIDevol vPIS vCOFINS vII'],
    ['ISSQNtot', 'ISSQN', Building2, t.ISSQNtot],
    ['retTrib', 'Retenções tributárias', FileText, r],
    ['IBSCBSTot', 'Reforma Tributária', Calculator, t.IBSCBSTot],
    ['ISTot', 'Imposto Seletivo', ReceiptText, t.ISTot],
  ].filter(([, , , o, keys]) => o && (!keys || full || keys.split(' ').some((k) => o[k] != null)));
  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        const hit = entries.find((e) => e.isIntersecting);
        if (hit) set(hit.target.id);
      },
      { rootMargin: '-15% 0px -55% 0px' },
    );
    document.querySelectorAll('.nf-section[id]').forEach((x) => observer.observe(x));
    return () => observer.disconnect();
  }, [full]);
  return (
    <>
      <h3>
        <Wallet />
        Resumo financeiro
      </h3>
      <div className="nf-metrics">
        {Object.entries(summary).map(([k, v]) => (
          <Metric
            key={k}
            title={labels[k]}
            active={k === (t.vNFTot != null ? 'vNFTot' : 'vNF')}
            value={display(k, v)}
            caption={v == null ? k : k+' - Informado no XML'}
          />
        ))}
      </div>
      <nav className="sticky top-0 z-10">
        {panels.map(([id, l, Icon]) => (
          <button
            key={id}
            aria-pressed={current === id}
            onClick={() => {
              const el = document.getElementById(id);
              el.open = true;
              el.scrollIntoView({
                behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth',
              });
              set(id);
            }}
          >
            {createElement(Icon)}
            {l}
          </button>
        ))}
      </nav>
      {panels.map(([id, l, Icon, o, keys]) => (
        <Section id={id} key={id} title={l} icon={Icon}>
          {id === 'IBSCBSTot' ? (
            <Reform data={o} />
          ) : id === 'retTrib' ? (
            <Compare
              columns={['Tributo', 'Base de cálculo', 'Valor retido']}
              rows={['PIS', 'COFINS', 'CSLL', 'IRRF', 'Prev'].map((k) => [
                k === 'Prev' ? 'Previdência Social' : k,
                display('vBC', r[k === 'Prev' ? 'vBCRetPrev' : 'vBC' + k]),
                display('vRet', r[k === 'IRRF' ? 'vIRRF' : 'vRet' + k]),
              ])}
            />
          ) : (
            <Fields path={'infNFe/total/' + (keys ? 'ICMSTot' : id)} data={o} only={keys} />
          )}
        </Section>
      ))}
    </>
  );
}
