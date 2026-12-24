import { createElement, useLayoutEffect, useRef, useState } from 'react';
import { ArrowLeft, FileText, Users, Landmark, List } from 'lucide-react';
import { CopyValue } from './components/Fiscal';
import { Catalog, Layout, Mode, display } from './components/values';
import catalog from './catalog.json';
import General from './tabs/NfeGeneralTab';
import Parties from './tabs/NfePartiesTab';
import Totals from './tabs/NfeTotalsTab';
import Items from './tabs/NfeItemsTab';
import './nfe.css';
const tabs = [
  ['Dados da NF-e', FileText, General],
  ['Partes', Users, Parties],
  ['Totais e Impostos', Landmark, Totals],
  ['Detalhamento dos Itens', List, Items],
];
export default function Reader({ note, back, item }) {
  const [full, set] = useState(false),
    [tab, select] = useState(item != null ? 3 : 0);
  const navigation = useRef(null);
  useLayoutEffect(() => {
    const bar = navigation.current;
    const active = bar.children[tab];
    const reveal = () => {
      const bounds = bar.getBoundingClientRect();
      const rect = active.getBoundingClientRect();
      if (rect.left < bounds.left) bar.scrollLeft += rect.left - bounds.left;
      else if (rect.right > bounds.right) bar.scrollLeft += rect.right - bounds.right;
    };
    reveal();
    const observer = new ResizeObserver(reveal);
    observer.observe(bar);
    observer.observe(active);
    return () => observer.disconnect();
  }, [tab]);
  const Active = tabs[tab][2];
  return (
    <Layout.Provider value={note.fiscal.infNFe['@versao']}>
    <Catalog.Provider value={catalog}>
      <Mode.Provider value={full}>
        <div className="nf nf-stack pb-10">
          <header className="nf-row">
            <button onClick={back}>
              <ArrowLeft />
              Voltar
            </button>
            <h2 className="text-xl font-semibold mr-auto">Leitor de NF-e</h2>
            <div className="flex gap-2" role="group" aria-label="Visualização">
              {['Simplificada', 'Completa'].map((l, i) => (
                <button key={l} aria-pressed={full === !!i} onClick={() => set(!!i)}>
                  {l}
                </button>
              ))}
            </div>
          </header>
          <div className="nf-box nf-row">
            <FileText />
            <div className="mr-auto min-w-0">
              <small>Chave de acesso</small>
              <strong className="font-mono">
                {note.chave?.match(/.{1,4}/g)?.join(' ') || 'Não informada'}
              </strong>
            </div>
            {!note.chaveValida && (
              <span role="alert" className="text-amber-700 dark:text-amber-300">
                Verifique o formato e o dígito da chave
              </span>
            )}
            <CopyValue text={note.chave} title="Copiar chave" />
            <div>
              <small>Situação no XML</small>
              <strong
                className={note.status === 'AUTORIZADA' ? 'text-emerald-700 dark:text-emerald-300' : ''}
              >
                {note.status}
              </strong>
            </div>
            <div>
              <small>Protocolo</small>
              {note.numeroProtocolo || 'Não informado'}
            </div>
            <div>
              <small>Recebimento</small>
              {display('dhRecbto', note.dataRecebimento)}
            </div>
          </div>
          <nav ref={navigation} aria-label="Leitor de NF-e">
            {tabs.map(([l, Icon], i) => (
              <button key={l} aria-pressed={tab === i} onClick={() => select(i)}>
                {createElement(Icon)}
                {l}
              </button>
            ))}
          </nav>
          <Active note={note} info={note.fiscal.infNFe} item={item} />
        </div>
      </Mode.Provider>
    </Catalog.Provider>
    </Layout.Provider>
  );
}
