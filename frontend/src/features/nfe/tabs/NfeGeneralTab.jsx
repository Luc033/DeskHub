import { useContext } from 'react';
import {
  FileText,
  ShieldCheck,
  Landmark,
  Files,
  Store,
  CreditCard,
  Link2,
  CalendarDays,
  Truck,
  Globe,
  ShoppingCart,
  MessageSquare,
  ClipboardList,
  Receipt,
  Calendar,
  Package,
} from 'lucide-react';
import { Section, Fields, Metric, Checks } from '../components/Fiscal';
import { Mode, display, omit } from '../components/values';
const panels = [
  ['gCompraGov', 'Compras governamentais', Landmark],
  ['NFref', 'Documentos referenciados', Files],
  ['infIntermed', 'Intermediador', Store],
  ['pag', 'Pagamentos', CreditCard],
  ['gPgtoVinc', 'Vinculação de pagamentos', Link2],
  ['cobr', 'Cobrança e parcelas', CalendarDays],
  ['transp', 'Transporte', Truck],
  ['exporta', 'Comércio exterior', Globe],
  ['compra', 'Informações de compra', ShoppingCart],
  ['infAdic', 'Informações complementares', MessageSquare],
  ['obs', 'Observações e processos', ClipboardList],
];
const emission = 'tpAmb tpEmis procEmi verProc cUF cNF cDV tpImp';
export default function General({ info, note }) {
  const full = useContext(Mode),
    i = info.ide || {},
    a = info.infAdic;
  const rest = omit(
    info,
    '@Id @versao ide emit dest det total retirada entrega autXML avulsa infRespTec infPAA ' +
      panels.map((x) => x[0]).join(' '),
  );
  return (
    <>
      <div className="nf-metrics">
        <Metric
          icon={Receipt}
          title="Número e série"
          value={i.nNF}
          caption={'Série ' + (i.serie || 'Não informada')}
        />
        <Metric icon={Calendar} title="Data de emissão" value={display('dhEmi', i.dhEmi || i.dEmi)} />
        <Metric
          icon={Package}
          title="Natureza da operação"
          value={i.natOp || 'Não informada'}
          caption={display('tpNF', i.tpNF)}
        />
      </div>
      <Section title="Identificação da operação" icon={FileText}>
        <Fields
          data={i}
          path="infNFe/ide"
          skip={emission + ' nNF serie dhEmi dEmi natOp gCompraGov NFref dhCont xJust'}
        />
      </Section>
      <Section title="Emissão e protocolo" icon={ShieldCheck}>
        <Fields data={i} path="infNFe/ide" only={emission} />
        <small>Versão do leiaute</small>
        {info['@versao']}
        <Fields data={note.fiscal.protNFe?.infProt} path="protNFe/infProt" />
        {(i.dhCont || i.xJust) && (
          <>
            <h4>Contingência</h4>
            <Fields data={i} path="infNFe/ide" only="dhCont xJust" />
          </>
        )}
      </Section>
      {panels.map(([k, title, Icon]) => {
        const ide = ['gCompraGov', 'NFref'].includes(k);
        const data = k === 'obs' ? omit(a, 'infAdFisco infCpl') : ide ? i[k] : info[k];
        if (!data || (k === 'obs' && !Object.keys(data).length)) return null;
        const path = ide ? 'infNFe/ide' : 'infNFe';
        return (
          <Section key={k} title={title} icon={Icon}>
            {Array.isArray(data) ? (
              <Fields data={{ [k]: data }} only={k} path={path} />
            ) : (
              <Fields
                data={data}
                path={path + '/' + (k === 'obs' ? 'infAdic' : k)}
                only={k === 'infAdic' ? 'infCpl infAdFisco' : undefined}
                skip={k === 'obs' ? 'infCpl infAdFisco' : ''}
              />
            )}
          </Section>
        );
      })}
      {Object.keys(rest).length > 0 && (
        <Section title="Outros grupos" icon={Files}>
          <Fields data={rest} inline path="infNFe" />
        </Section>
      )}
      {full && <Fields data={note.fiscal.infNFeSupl} path="infNFeSupl" />}
      <Section title="Conferência da nota" initial={false}>
        <Checks rows={note.checks.document} />
      </Section>
    </>
  );
}
