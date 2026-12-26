import { useState, useMemo, useEffect, useRef, useLayoutEffect, createElement } from 'react';
import {
  ArrowLeft,
  FileText,
  Boxes,
  Landmark,
  Truck,
  ClipboardCheck,
  CodeXml,
  Download,
  ChevronRight,
  Users,
} from 'lucide-react';
import { Mode, Layout, Catalog, display } from '../components/values';
import { CopyValue } from '../components/Fiscal';
import Parties from '../tabs/NfePartiesTab';
import { download } from '../batch/config';
import catalog from '../catalog.json';
import { indexNote, money, checkTag, severity } from './model';
import { Explorer, Fields, SearchBox, Reviews } from './Fields';
import { reveal } from './scroll';
import Products from './Products';
import '../nfe.css';
import './reader.css';
const tabs = ['Visão geral', 'Itens', 'Tributos e totais', 'Logística e financeiro', 'Conferências', 'XML'];
const icons = [FileText, Boxes, Landmark, Truck, ClipboardCheck, CodeXml];
const logistics = ['transp', 'cobr', 'pag', 'infIntermed', 'compra', 'exporta'];
const section = (f) => f.node.path.split('/')[1];
const area = (f) =>
  f.node.index != null ? 1 : section(f) === 'total' ? 2 : logistics.includes(section(f)) ? 3 : 0;
const statuses = ['match', 'invalid', 'difference', 'unavailable', 'notApplicable'];
function Overview({ ctx }) {
  const { data, show, level, target } = ctx;
  const { main, info, counts } = data;
  const [party, open] = useState(false);
  const core = main.filter((f) => area(f) === 0);
  const minimal = core.filter((f) =>
    [
      'natOp',
      'tpNF',
      'finNFe',
      'tpAmb',
      'CRT',
      'indFinal',
      'indPres',
      'idDest',
      'dhEmi',
      'dEmi',
      'tpEmis',
      'mod',
      'nProt',
      'dhRecbto',
      'xMotivo',
      'cStat',
    ].includes(f.tag),
  );
  const total = info.total?.ICMSTot || {};
  return (
    <div className="fx-overview">
      {target && (
        <section>
          <h3>Campo localizado</h3>
          <Fields ctx={ctx} fields={[target]} />
        </section>
      )}
      <section>
        <h3>
          <FileText />
          Operação e emissão
        </h3>
        <Fields fields={minimal} all ctx={ctx} />
      </section>
      <div className="fx-side">
        <section>
          <h3>
            <Users />
            Participantes
          </h3>
          {[
            ['Emitente', info.emit],
            ['Destinatário', info.dest],
          ].map(([title, p]) => (
            <div className="fx-party" key={title}>
              <small>{title}</small>
              <b>{p?.xNome || 'Não informado'}</b>
              <span>{p?.CNPJ || p?.CPF || p?.idEstrangeiro}</span>
            </div>
          ))}
          <button onClick={() => open(!party)} aria-expanded={party}>
            {party ? 'Ocultar detalhes' : 'Endereços e demais participantes'}
            <ChevronRight />
          </button>
        </section>
        <section>
          <h3>
            <Landmark />
            Composição financeira
          </h3>
          <div className="fx-values">
            {['vProd', 'vDesc', 'vFrete', 'vSeg', 'vOutro', 'vNF'].map(
              (k, i) =>
                total[k] != null && (
                  <div key={k}>
                    <small>
                      {['Produtos', 'Descontos', 'Frete', 'Seguro', 'Outras despesas', 'Total da nota'][i]}
                    </small>
                    <b>{money(total[k])}</b>
                  </div>
                ),
            )}
          </div>
          <button onClick={() => show(2)}>
            Tributos e totais
            <ChevronRight />
          </button>
        </section>
        <section>
          <h3>
            <ClipboardCheck />
            Conferências
          </h3>
          <div className="fx-values">
            {statuses.map((s) => (
              <div key={s}>
                <small>{severity[s]}</small>
                <b>{counts[s] || 0}</b>
              </div>
            ))}
          </div>
          <button onClick={() => show(4)}>
            Ver conferências
            <ChevronRight />
          </button>
        </section>
      </div>
      {party && (
        <div className="nf-stack fx-all">
          <Parties info={info} note={data.note} />
        </div>
      )}
      <section className="fx-all">
        <h3>Informações complementares e referências</h3>
        <Fields
          fields={
            level
              ? core
              : core.filter(
                  (f) => ['infAdic', 'autXML'].includes(section(f)) || f.node.path.includes('/NFref/'),
                )
          }
          ctx={ctx}
        />
        {!level && (
          <button onClick={() => ctx.save({ level: 1 })}>Exibir todos os campos do documento</button>
        )}
      </section>
    </div>
  );
}
const taxNames = {
  vICMS: 'ICMS',
  vST: 'ICMS-ST',
  vFCP: 'FCP',
  vFCPST: 'FCP',
  vFCPSTRet: 'FCP',
  vIPI: 'IPI',
  vII: 'II',
  vPIS: 'PIS',
  vCOFINS: 'COFINS',
  vIBS: 'IBS',
  vCBS: 'CBS',
  vIS: 'Imposto Seletivo',
  vISS: 'ISSQN',
  vICMSUFDest: 'DIFAL',
};
function Totals({ ctx }) {
  const { data, show, goProfile } = ctx;
  const fields = data.main.filter((f) => area(f) === 2);
  return (
    <section>
      <h3>Tributos informados e conferência dos totalizadores</h3>
      <p>
        Valores originais do XML. As colunas de cálculo e diferença usam apenas as verificações executadas
        pelo DeskHub.
      </p>
      <div className="fx-table">
        <table>
          <thead>
            <tr>
              {['Grupo / campo', 'Informado', 'Calculado', 'Diferença', 'Conferência', 'Investigar'].map(
                (k) => (
                  <th scope="col" key={k}>
                    {k}
                  </th>
                ),
              )}
            </tr>
          </thead>
          <tbody>
            {fields
              .filter((f) => /^v/.test(f.tag))
              .map((f) => {
                const r = f.node.path.includes('/ICMSTot/')
                  ? data.note.checks.document.find((r) => checkTag(r) === f.tag)
                  : null;
                const p =
                  taxNames[f.tag] ||
                  (['vProd', 'vFrete', 'vDesc', 'vSeg', 'vOutro'].includes(f.tag) ? 'Comercial' : null);
                return (
                  <tr key={f.node.number}>
                    <th scope="row">
                      <button onClick={() => ctx.xml(f.node)}>
                        {f.node.parent.tag} · {f.tag}
                      </button>
                    </th>
                    <td>{money(f.value)}</td>
                    <td>{money(r?.calculated)}</td>
                    <td>{money(r?.difference)}</td>
                    <td>
                      {r ? <button onClick={() => show(4)}>{severity[r.state]}</button> : 'Não avaliada'}
                    </td>
                    <td>
                      {p && (
                        <button onClick={() => goProfile(p)}>
                          {p}
                          <ChevronRight />
                        </button>
                      )}
                    </td>
                  </tr>
                );
              })}
          </tbody>
        </table>
      </div>
      <h3>Composição e demais valores declarados</h3>
      <Fields ctx={ctx} fields={fields} all />
    </section>
  );
}
function Finance({ ctx }) {
  const fields = ctx.data.main.filter((f) => area(f) === 3);
  const groups = logistics.filter((k) => fields.some((f) => section(f) === k));
  const [key, set] = useState(section(ctx.target || fields[0] || { node: { path: '' } }) || groups[0]);
  if (!groups.length) return <p className="fx-empty">Sem dados logísticos ou financeiros neste XML.</p>;
  return (
    <section>
      <div className="fx-band">
        {groups.map((k) => (
          <button key={k} aria-pressed={key === k} onClick={() => set(k)}>
            {
              ['Transporte', 'Cobrança', 'Pagamentos', 'Intermediário', 'Compra', 'Exportação'][
                logistics.indexOf(k)
              ]
            }
          </button>
        ))}
      </div>
      <Fields ctx={ctx} all fields={fields.filter((f) => section(f) === key)} />
    </section>
  );
}
export default function IndividualReader({ note, back, owner }) {
  const data = useMemo(() => indexNote(note), [note]);
  const storage = 'deskhub.reader.layout.' + owner;
  const [prefs, update] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem(storage)) || {};
    } catch {
      return {};
    }
  });
  const save = (patch) => update((prev) => ({ ...prev, ...patch }));
  useEffect(() => {
    try {
      localStorage.setItem(storage, JSON.stringify(prefs));
    } catch {
      /* unavailable in private sessions */
    }
  }, [prefs, storage]);
  const [tab, change] = useState(0),
    [mode, setMode] = useState(0),
    [group, setGroup] = useState('Resumo'),
    [item, setItem] = useState(data.items[0]),
    [target, mark] = useState(null),
    [selected, selectNode] = useState(null),
    [profile, setProfile] = useState('Comercial'),
    [filter, setFilter] = useState({}),
    [detail, setDetail] = useState(false),
    [visit, setVisit] = useState(false);
  const bar = useRef(null);
  const level = prefs.level || 0;
  function show(t) {
    mark(null);
    change(t);
    if (t === 1) setVisit(true);
  }
  function openItem(it, k, node) {
    show(1);
    setItem(it);
    setGroup(k);
    setDetail(true);
    setMode(0);
    mark(node || null);
  }
  function xml(node) {
    show(5);
    selectNode(node);
  }
  function go(f) {
    if (!f.meta && f.node.index == null) return xml(f.node);
    if (area(f) === 1) {
      setFilter({});
      return openItem(data.items[f.node.index], f.group, f.node);
    }
    show(area(f));
    mark(f.node);
  }
  function goProfile(p) {
    show(1);
    setMode(1);
    setProfile(p);
    setFilter({ hide: true });
  }
  const ctx = {
    tab,
    data,
    level,
    prefs,
    save,
    mode,
    setMode,
    profile,
    setProfile,
    item,
    group,
    openItem,
    detail,
    setDetail,
    target,
    show,
    go,
    xml,
    selected,
    selectNode,
    filter,
    setFilter,
    goProfile,
  };
  const { ide = {}, emit, dest, total } = data.info;
  useLayoutEffect(() => {
    reveal(bar.current.children[tab]);
  }, [tab]);
  return (
    <Catalog.Provider value={catalog}>
      <Layout.Provider value={data.info['@versao']}>
        <Mode.Provider value={level > 0}>
          <div className="nf fx">
            <header>
              <div className="fx-row">
                <button onClick={back} aria-label="Voltar" title="Voltar">
                  <ArrowLeft />
                  <span>Voltar</span>
                </button>
                <div className="fx-grow">
                  <h2>
                    {ide.mod === '65' ? 'NFC-e' : 'NF-e'} {ide.nNF || '—'}{' '}
                    <small>
                      Série {ide.serie || '—'} · Modelo {ide.mod || '—'} ·{' '}
                      {display('dhEmi', ide.dhEmi || ide.dEmi)}
                    </small>
                  </h2>
                  <p title={[emit?.xNome, dest?.xNome].join(' → ')}>
                    {emit?.xNome || 'Emitente não informado'} → {dest?.xNome || 'Destinatário não informado'}
                  </p>
                </div>
                <strong className="fx-total">
                  {money(total?.ICMSTot?.vNF)}
                  <small>XML · {note.status || 'Sem situação'}</small>
                </strong>
                <SearchBox data={data} go={go} />
                <select
                  aria-label="Nível de visualização"
                  value={level}
                  onChange={(e) => save({ level: Number(e.target.value) })}
                >
                  {['Essencial', 'Completo', 'Técnico'].map((v, i) => (
                    <option key={v} value={i}>
                      {v}
                    </option>
                  ))}
                </select>
              </div>
              <div className="fx-key">
                <code>{note.chave?.match(/.{1,4}/g)?.join(' ') || 'Sem chave'}</code>
                <CopyValue title="Copiar chave" text={note.chave} />
                {!note.chaveValida && <small className="fx-error">Confira a chave</small>}
                <small>
                  Protocolo {note.numeroProtocolo || 'não informado'} ·{' '}
                  {display('dhRecbto', note.dataRecebimento)}
                </small>
                <button
                  onClick={() =>
                    download(
                      'documento.xml',
                      note.original || new Blob([note.source], { type: 'application/xml' }),
                    )
                  }
                >
                  <Download />
                  Baixar XML
                </button>
              </div>
            </header>
            <nav className="fx-band" ref={bar} data-scroll="" aria-label="Leitor de NF-e">
              {tabs.map((t, i) => (
                <button key={t} aria-pressed={tab === i} onClick={() => show(i)}>
                  {createElement(icons[i])}
                  {i === 1 ? t + ' (' + data.items.length + ')' : t}
                </button>
              ))}
            </nav>
            {visit && (
              <div hidden={tab !== 1} className="fx-frame">
                <Products ctx={ctx} />
              </div>
            )}
            {tab === 5 ? (
              <Explorer ctx={ctx} />
            ) : (
              tab !== 1 && (
                <div
                  key={tab}
                  className="fx-scroll fx-page"
                  role="region"
                  aria-label={tabs[tab]}
                  data-scroll=""
                  tabIndex={0}
                >
                  {tab === 0 ? (
                    <Overview ctx={ctx} />
                  ) : tab === 2 ? (
                    <Totals ctx={ctx} />
                  ) : tab === 3 ? (
                    <Finance key={target?.number} ctx={ctx} />
                  ) : (
                    <Reviews ctx={ctx} checks={data.checks} />
                  )}
                </div>
              )
            )}
          </div>
        </Mode.Provider>
      </Layout.Provider>
    </Catalog.Provider>
  );
}
