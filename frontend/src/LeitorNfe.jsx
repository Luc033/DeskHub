import {request as apiRequest} from './lib/api.js';
import {useState,useRef} from 'react';
import {Key,Info,FileX2,ArrowLeft} from 'lucide-react';
import {EntryHeader,Individual} from './features/nfe/Entry';
import BatchNfeAnalyzer from './features/nfe/batch/Workspace';
import IndividualReader from './features/nfe/individual/IndividualReader'
const codigosUF = { '11': 'RO', '12': 'AC', '13': 'AM', '14': 'RR', '15': 'PA', '16': 'AP', '17': 'TO', '21': 'MA', '22': 'PI', '23': 'CE', '24': 'RN', '25': 'PB', '26': 'PE', '27': 'AL', '28': 'SE', '29': 'BA', '31': 'MG', '32': 'ES', '33': 'RJ', '35': 'SP', '41': 'PR', '42': 'SC', '43': 'RS', '50': 'MS', '51': 'MT', '52': 'GO', '53': 'DF' };
const codigosMod = { '55': 'NF-e', '65': 'NFC-e', '57': 'CT-e', '67': 'CT-e OS', '59': 'CF-e (SAT)' };
const tpEmissaoDict = { '1': 'Normal', '2': 'Contingência FS', '3': 'Contingência SCAN', '4': 'Contingência DPEC', '5': 'Contingência FSDA', '6': 'Contingência SVC-AN', '7': 'Contingência SVC-RS', '9': 'Contingência Offline' };

const formatarData = (dataString) => {
  if (!dataString) return "";
  const data = new Date(dataString);
  if (isNaN(data.getTime())) return dataString;
  const dia = String(data.getDate()).padStart(2, '0');
  const mes = String(data.getMonth() + 1).padStart(2, '0');
  const ano = data.getFullYear();
  const hora = String(data.getHours()).padStart(2, '0');
  const min = String(data.getMinutes()).padStart(2, '0');
  return `${dia}/${mes}/${ano} às ${hora}:${min}`;
};

const formatarDocumento = (doc) => {
  if (!doc) return "";
  const limpo = doc.replace(/\D/g, '');
  if (limpo.length === 11) return limpo.replace(/(\d{3})(\d{3})(\d{3})(\d{2})/, "$1.$2.$3-$4");
  if (limpo.length === 14) return limpo.replace(/(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})/, "$1.$2.$3/$4-$5");
  return doc;
};

const formatarChave = (chave) => {
  if (!chave || chave.length !== 44) return chave;
  return chave.match(/.{1,4}/g).join(' ');
};

export default function LeitorNfe({onExit,owner}) {
  const [view, setView] = useState(() => location.hash.startsWith('#fiscal/') ? 'batch' : 'menu');
  const [xmlText, setXmlText] = useState('');
  const [chaveInput, setChaveInput] = useState('');
  const [error, setError] = useState(null);
  const [processing,setProcessing]=useState('');
  const lock=useRef(false);
  const [visited,setVisited]=useState(view==='batch');
  function change(mode){
    if(mode==='batch')setVisited(true);
    setView(mode);
  }
  const [nfeData, setNfeData] = useState(null);
  const [chaveData, setChaveData] = useState(null);
  
  const resetarApp = () => {
    setView('menu');

    setError(null);
    setNfeData(null);
    setChaveData(null);
  };
  const processXMLFile = async (file,source) => {
    if(lock.current)return;
    if (!file || !file.name.toLowerCase().endsWith('.xml')) {
      setError({file:'Selecione um único arquivo no formato .xml.'});
      return;
    }
    lock.current=true;
    setError(null);
    setProcessing(source);
    try {
      const formData = new FormData();
      formData.append("file", file);

      const response = await apiRequest(
        "/api/nfe/normalize",
        {
          method: "POST",
          body: formData,
        },
      );

      const text = await response.text();

      let data = {};

      if (text) {
        try {
          data = JSON.parse(text);
        } catch {
          data = {
            error: text,
          };
        }
      }

      if (!response.ok) {
        throw new Error(
          data.error ||
            data.detail ||
            "Não foi possível processar o XML da NF-e.",
        );
      }

      if (data.documentType === "CANCELLATION") {
        const cancellation = data.cancellation || {};

        setNfeData({
          tipo: cancellation.descricao || cancellation.tipoEvento,
          confirmado:cancellation.confirmado,
          chave: cancellation.chave,
          data: cancellation.dataEvento,
          protocolo: cancellation.numeroProtocolo,
          justificativa: cancellation.justificativa,
          cStat: cancellation.cStat,
          motivo: cancellation.motivo,
        });

        setView("cancelamento");
        return;
      }

      if (
        data.documentType !== "NFE" ||
        !data.nfe
      ) {
        throw new Error(
          "O serviço não retornou uma NF-e válida.",
        );
      }

      setNfeData({...data.nfe,source:await file.text(),original:file});

      setView("nfe");

    } catch (err) {
      setError({[source]:err instanceof TypeError?'Não foi possível conectar ao serviço. Tente novamente.':err.message});
    } finally {
      lock.current=false;
      setProcessing('');
    }
  };
  const handleAnalisarChave = () => {
    const chaveLimpa = chaveInput.toUpperCase().replace(/\s/g, '');
    if(!/^[0-9]{6}[A-Z0-9]{12}[0-9]{26}$/.test(chaveLimpa)) {
      setError({ key: chaveLimpa.length===44?"Confira os caracteres da chave de acesso.":"A chave de acesso deve conter exatamente 44 caracteres." });
      return;
    }
    
    setError(null);
    const sum = [...chaveLimpa.slice(0,43)].reverse().reduce((acc,c,i)=>acc+(c.charCodeAt(0)-48)*(2+i%8),0);
    const digit = 11-sum%11;
    if ((digit>=10?0:digit)!==Number(chaveLimpa[43]) || !['55','65'].includes(chaveLimpa.slice(20,22)) || !/^(0[1-9]|1[0-2])$/.test(chaveLimpa.slice(4,6))) {
      setError({key:'Confira o mês, o modelo e o dígito verificador da chave.'});
      return;
    }
    const uf = chaveLimpa.substring(0, 2);
    const aamm = chaveLimpa.substring(2, 6); 
    const cnpj = chaveLimpa.substring(6, 20);
    const mod = chaveLimpa.substring(20, 22);
    const serie = parseInt(chaveLimpa.substring(22, 25), 10); 
    const nnf = parseInt(chaveLimpa.substring(25, 34), 10);
    const tpEmis = chaveLimpa.substring(34, 35);

    setChaveData({
      chaveFull: formatarChave(chaveLimpa),
      uf: codigosUF[uf] ? `${codigosUF[uf]} (${uf})` : `Desconhecido (${uf})`,
      data: `${aamm.substring(2, 4)}/20${aamm.substring(0, 2)}`,
      cnpj: /[A-Z]/.test(cnpj)?cnpj:formatarDocumento(cnpj),
      mod: codigosMod[mod] ? `${codigosMod[mod]} (${mod})` : `Documento ${mod}`,
      serie: serie.toString(),
      nnf: nnf.toString(),
      tpEmis: tpEmissaoDict[tpEmis] || `Tipo ${tpEmis}`
    });
    setView('chave');
  };

  return (
  <div className={'w-full max-w-none min-w-0 mx-0 h-[calc(100dvh-6rem)] overflow-y-auto overscroll-contain '+(view==='menu'||view==='batch'||view==='nfe'?'bg-[#f6f8fa] dark:bg-slate-900':'space-y-6 px-1 sm:px-2 pb-12')}>
      
      {view==='menu'&&<div className="fe-shell"><div className="fe">
        <EntryHeader busy={!!processing} back={onExit} change={change}/>
        <Individual text={xmlText} setText={setXmlText} access={chaveInput} setAccess={setChaveInput}
          processing={processing} error={error} clear={()=>setError(null)} decode={handleAnalisarChave}
          upload={files=>processXMLFile(files.length===1?files[0]:null,'file')}
          analyze={()=>processXMLFile(new File([xmlText],'nfe-colada.xml',{type:'application/xml'}),'text')}/>
      </div></div>}
      {visited&&<div hidden={view!=='batch'}><BatchNfeAnalyzer onBack={resetarApp} change={change}/></div>}
      {(view==='chave'||view==='cancelamento')&&<button aria-label="Voltar" onClick={resetarApp} className="inline-flex items-center gap-2 p-3 dark:text-white"><ArrowLeft/>Voltar</button>}
      {view === 'chave' && chaveData && (
        <div className="w-full max-w-none min-w-0 space-y-6 animate-in fade-in">
          <div className="bg-[#175676] dark:bg-slate-800 rounded-xl p-8 text-white dark:text-slate-100 shadow-md border border-transparent dark:border-slate-700 relative overflow-hidden">
            <Key className="absolute -right-6 -bottom-6 h-48 w-48 text-white/20 dark:text-slate-600 opacity-30" />
            <div className="relative z-10">
              <h2 className="text-white/70 dark:text-[#F2C94C] font-bold tracking-widest uppercase text-xs mb-2">Chave de Acesso Decodificada</h2>
              <p className="font-mono text-xl sm:text-2xl font-bold tracking-wider mb-6 break-all">{chaveData.chaveFull}</p>
              
              <div className="grid grid-cols-2 md:grid-cols-4 gap-6 bg-white/10 dark:bg-slate-900/50 p-6 rounded-lg backdrop-blur-sm border border-white/20 dark:border-slate-700">
                <div><p className="text-white/60 dark:text-slate-400 text-xs font-bold uppercase mb-1">Estado (UF)</p><p className="text-lg font-bold">{chaveData.uf}</p></div>
                <div><p className="text-white/60 dark:text-slate-400 text-xs font-bold uppercase mb-1">Emissão</p><p className="text-lg font-bold">{chaveData.data}</p></div>
                <div className="md:col-span-2"><p className="text-white/60 dark:text-slate-400 text-xs font-bold uppercase mb-1">CNPJ do Emitente</p><p className="text-lg font-bold">{chaveData.cnpj}</p></div>
                <div><p className="text-white/60 dark:text-slate-400 text-xs font-bold uppercase mb-1">Modelo</p><p className="text-lg font-bold">{chaveData.mod}</p></div>
                <div><p className="text-white/60 dark:text-slate-400 text-xs font-bold uppercase mb-1">Série</p><p className="text-lg font-bold">{chaveData.serie}</p></div>
                <div><p className="text-white/60 dark:text-slate-400 text-xs font-bold uppercase mb-1">Número</p><p className="text-lg font-bold">{chaveData.nnf}</p></div>
                <div><p className="text-white/60 dark:text-slate-400 text-xs font-bold uppercase mb-1">Tipo de Emissão</p><p className="text-lg font-bold">{chaveData.tpEmis}</p></div>
              </div>
            </div>
          </div>
          
          <div className="bg-[#F2C94C]/10 dark:bg-yellow-900/10 border border-[#F2C94C]/30 dark:border-yellow-700/50 text-slate-800 dark:text-yellow-100 p-4 rounded-lg text-sm">
            <div className="flex items-start gap-3">
              <Info className="h-5 w-5 shrink-0 mt-0.5 text-[#C9A02A]" />
              <p>
                A chave permite apenas a decodificação das informações contidas nos 44 caracteres.
                Para visualizar produtos, impostos, MVA, ICMS ST, FCP e demais dados fiscais,
                importe o XML ou cole o conteúdo completo do documento.
              </p>
            </div>
          </div>
        </div>
      )}

      {/* VIEW: CANCELAMENTO */}
      {view === 'cancelamento' && nfeData && (
        <div className="bg-white dark:bg-slate-800 p-6 rounded-xl shadow-sm border border-red-200 dark:border-red-900/50 space-y-4 animate-in fade-in">
          <div className="flex items-center gap-3 text-red-600 dark:text-red-400 border-b border-red-100 dark:border-red-900/30 pb-4">
              <FileX2 className="h-8 w-8" />
              <h2 className="text-xl font-bold">Evento fiscal - {nfeData.tipo}</h2><p>{nfeData.confirmado?'Cancelamento registrado no XML':'Sem confirmação de cancelamento'} {nfeData.cStat} {nfeData.motivo}</p>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-2">
              <div>
                  <p className="text-sm font-bold text-slate-500 dark:text-slate-400 mb-1">Chave de Acesso</p>
                  <p className="font-mono text-sm sm:text-base font-semibold text-slate-800 dark:text-slate-200 break-all">{formatarChave(nfeData.chave)}</p>
              </div>
              <div></div>
              <div>
                  <p className="text-sm font-bold text-slate-500 dark:text-slate-400 mb-1">Data e hora do evento</p>
                  <p className="font-semibold text-slate-800 dark:text-slate-200 text-lg">{formatarData(nfeData.data)}</p>
              </div>
              <div>
                  <p className="text-sm font-bold text-slate-500 dark:text-slate-400 mb-1">Número do Protocolo</p>
                  <p className="font-mono font-medium text-slate-800 dark:text-slate-200 text-lg">{nfeData.protocolo}</p>
              </div>
              <div className="md:col-span-2 bg-slate-50 dark:bg-slate-900/50 p-4 rounded-lg border border-slate-200 dark:border-slate-700">
                  <p className="text-sm font-bold text-slate-500 dark:text-slate-400 mb-1">Justificativa Registrada</p>
                  <p className="text-slate-800 dark:text-slate-300 italic whitespace-pre-wrap">"{nfeData.justificativa}"</p>
              </div>
          </div>
        </div>
      )}

      {view==='nfe'&&nfeData&&<IndividualReader owner={owner} note={nfeData} back={resetarApp}/>}
    </div>
  )
}
