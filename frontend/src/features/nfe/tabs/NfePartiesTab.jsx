import { Store, User, PackageMinus, MapPin, ShieldCheck, Landmark, CodeXml } from 'lucide-react';
import { Section, Fields, CopyValue } from '../components/Fiscal';
import { display } from '../components/values';
function Party({ data, role, title, icon }) {
  const addr = 'ender' + (role === 'emit' ? 'Emit' : 'Dest'),
    a = data?.[addr],
    p = 'infNFe/' + role;
  const text =
    a &&
    ['xLgr', 'nro', 'xCpl', 'xBairro', 'xMun', 'UF', 'CEP', 'xPais']
      .map((k) => a[k])
      .filter(Boolean)
      .join(', ');
  const tax = role === 'emit' ? 'CRT tpRegimeIBSCBS' : 'indIEDest';
  return (
    <Section title={title} icon={icon}>
      {!data ? (
        'Não informado'
      ) : (
        <>
          <strong className="text-lg">{data.xNome}</strong>
          <div className="text-[13px]">{data.xFant}</div>
          <Fields data={data} path={p} skip={'xNome xFant email ' + tax + ' ' + addr} />
          <div className="nf-active rounded-lg p-3 my-3">
            <h3>Enquadramento fiscal</h3>
            <Fields data={data} path={p} only={tax} />
          </div>
          <h3>Endereço</h3>
          {a ? (
            <>
              {['xLgr nro', 'xCpl xBairro', 'xMun UF', 'CEP cMun', 'xPais cPais'].map((r, i) => (
                <div
                  key={r}
                  className="grid gap-2 py-1"
                  style={{ gridTemplateColumns: i ? '1fr 1fr' : '3fr 1fr' }}
                >
                  {r.split(' ').map((k) => (
                    <Fields key={k} data={a} path={p + '/' + addr} only={k} />
                  ))}
                </div>
              ))}
              <CopyValue text={text} caption="Copiar endereço completo" title="Copiar endereço completo" />
            </>
          ) : (
            'Não informado'
          )}
          <h4>Contato</h4>
          <div className="nf-row">
            {display('fone', a?.fone)}
            <CopyValue text={a?.fone} />
            {data.email}
            <CopyValue text={data.email} />
          </div>
        </>
      )}
    </Section>
  );
}
export default function Parties({ info }) {
  return (
    <div className="nf-pair">
      <Party data={info.emit} role="emit" icon={Store} title="Dados do emitente" />
      <Party data={info.dest} role="dest" icon={User} title="Dados do destinatário" />
      {[
        [PackageMinus, 'retirada', 'Local de retirada'],
        [MapPin, 'entrega', 'Local de entrega'],
        [ShieldCheck, 'autXML', 'Autorizados a acessar o XML'],
        [Landmark, 'avulsa', 'Fisco emitente'],
        [CodeXml, 'infRespTec', 'Responsável técnico'],
        [ShieldCheck, 'infPAA', 'Provedor de Assinatura e Autorização'],
      ].map(
        ([Icon, k, t]) =>
          info[k] && (
            <Section key={k} icon={Icon} title={t}>
              <Fields data={info} path="infNFe" only={k} />
            </Section>
          ),
      )}
    </div>
  );
}
