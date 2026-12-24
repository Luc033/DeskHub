import { fragments } from './fragments';
import { useState } from 'react';
import {
  Package,
  Landmark,
  Map,
  Receipt,
  Calculator,
  ReceiptText,
  Building2,
  Globe,
  Files,
  Boxes,
  FileText,
  ClipboardCheck,
  CodeXml,
} from 'lucide-react';
import { Section, Fields, Checks, CopyValue, Compare } from '../components/Fiscal';
import { pick, omit, display } from '../components/values';
import { Reform } from '../tabs/NfeTotalsTab';
function Xml({ source, index }) {
  const [q, set] = useState(''),
    [open, toggle] = useState(false);
  const xml = open ? fragments(source)[index] || '' : '';
  return (
    <>
      <button onClick={() => toggle(!open)} aria-expanded={open}>
        <CodeXml />
        Visualizar XML do item
      </button>
      {open && (
        <>
          <div className="nf-row">
            <input
              type="search"
              placeholder="Pesquisar no XML"
              value={q}
              onChange={(e) => set(e.target.value)}
            />
            <CopyValue text={xml} />
          </div>
          <pre className="nf-scroll max-h-80">
            {xml
              ? xml.split(/(<[^>]+>)/g).map((x, i) => (
                  <span key={i} className={i % 2 ? 'text-emerald-600' : ''}>
                    {q
                      ? x.split(q).map((s, j) => (
                          <span key={j}>
                            {j > 0 && <mark>{q}</mark>}
                            {s}
                          </span>
                        ))
                      : x}
                  </span>
                ))
              : 'Trecho indisponível'}
          </pre>
        </>
      )}
    </>
  );
}
const fed = 'PIS COFINS IPI PISST COFINSST II';
function Federal({ tax }) {
  const taxes = ['PIS', 'COFINS'].map((k) => Object.values(tax[k] || {})[0]);
  return (
    <Compare
      columns={['Informação', 'PIS', 'COFINS']}
      rows={['CST', 'vBC', 'qBCProd', 'p', 'vAliqProd', 'v'].map((t) => [
        t === 'p' ? 'Alíquota' : t === 'v' ? 'Valor' : t,
        ...taxes.map((o, i) => {
          const key = t.length === 1 ? t + (i ? 'COFINS' : 'PIS') : t;
          return display(key, o?.[key]);
        }),
      ])}
    />
  );
}
export default function ItemDetails({ row, index, note }) {
  const { prod = {}, imposto: tax = {} } = row,
    more = 'DI detExport',
    special = 'rastro veicProd med arma comb nRECOPI agropecuario';
  const panels = [
    [Package, 'Informações do produto', omit(prod, more + ' ' + special), 'prod'],
    [Landmark, 'ICMS e substituição tributária', tax.ICMS, 'imposto/ICMS'],
    [Map, 'DIFAL e FCP', tax.ICMSUFDest, 'imposto/ICMSUFDest'],
    [Receipt, 'Tributos federais', pick(tax, fed), 'imposto'],
    [Calculator, 'IBS e CBS', tax.IBSCBS, 'imposto/IBSCBS'],
    [ReceiptText, 'Imposto Seletivo', tax.IS, 'imposto/IS'],
    [Building2, 'ISSQN', tax.ISSQN, 'imposto/ISSQN'],
    [Globe, 'Importação e exportação', pick(prod, more), 'prod'],
    [Files, 'Documentos referenciados', pick(row, 'DFeReferenciado'), ''],
    [Boxes, 'Grupos específicos', pick(prod, special), 'prod'],
    [
      FileText,
      'Informações adicionais',
      {
        ...omit(row, 'prod imposto DFeReferenciado'),
        ...omit(tax, fed + ' ICMS ICMSUFDest IBSCBS IS ISSQN'),
      },
      '',
    ],
    [ClipboardCheck, 'Conferência do item'],
  ];
  return (
    <div className="nf-inline">
      <h4>
        Item {row['@nItem']} - {prod.xProd}
      </h4>
      {panels.map(([Icon, t, data, path], i) => (
        <Section key={t} title={t} icon={Icon} initial={i === 0}>
          {i === 11 ? (
            <Checks rows={note.checks.items[index]} />
          ) : !data || !Object.keys(data).length ? (
            'Não informado'
          ) : i === 4 ? (
            <Reform item data={data} />
          ) : (
            <>
              {i === 3 && <Federal tax={tax} />}
              <Fields
                path={'infNFe/det' + (path ? '/' + path : '')}
                inline={i !== 1 && i !== 2 && i !== 5 && i !== 6}
                data={data}
              />
            </>
          )}
          {i === 10 && <Xml index={index} source={note.source} />}
        </Section>
      ))}
    </div>
  );
}
