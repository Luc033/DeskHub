import { LoadingIndicator } from './shared/components/LoadingIndicator';
import {request as apiRequest} from './lib/api.js';
import React, { useState } from 'react';
import { 
  UploadCloud, Code, FileCode, Search, ArrowRight, AlertCircle, Key, Info, 
  FileX2, Store, User, CircleDollarSign, PieChart, TrendingDown, Tags, 
  List, ChevronDown, ChevronUp, Percent, Map, Landmark, Receipt,
  Clock, CheckCircle2, Users, MessageSquare, FileArchive, ArrowLeft,
  PackageOpen
} from 'lucide-react';
import BatchNfeAnalyzer from './features/nfe/batch/Workspace';
import Reader from './features/nfe/Reader'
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

export default function LeitorNfe() {
  const [view, setView] = useState(() => location.hash.startsWith('#fiscal/') ? 'batch' : 'menu');
  const [xmlText, setXmlText] = useState('');
  const [chaveInput, setChaveInput] = useState('');
  const [error, setError] = useState(null);
  const [isDragging, setIsDragging] = useState(false);
  const [isProcessingXml, setIsProcessingXml] = useState(false);
  
  const [nfeData, setNfeData] = useState(null);
  const [chaveData, setChaveData] = useState(null);
  
  const resetarApp = () => {
    setView('menu');
    setXmlText('');
    setChaveInput('');
    setError(null);
    setNfeData(null);
    setChaveData(null);
  };
  const processXMLFile = async (file) => {
    if (!file) {
      return;
    }

    if (!file.name.toLowerCase().endsWith(".xml")) {
      setError({
        title: "Formato Inválido",
        message: "Por favor, selecione um arquivo XML válido.",
      });
      return;
    }

    setError(null);
    setIsProcessingXml(true);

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

      setNfeData({...data.nfe,source:await file.text()});

      setView("nfe");

    } catch (err) {
      setError({
        title: "Erro na Validação",
        message: err.message,
      });

    } finally {
      setIsProcessingXml(false);
    }
  };

  const handleFileUpload = async (file) => {
    await processXMLFile(file);
  };

  const handleAnalisarTextoXML = async () => {
    const text = xmlText.trim();

    if (!text) {
      setError({
        title: "Texto Inválido",
        message: "Cole o conteúdo do XML antes de processar.",
      });

      return;
    }

    const xmlFile = new File(
      [text],
      "nfe-colada.xml",
      {
        type: "application/xml",
      },
    );

    await processXMLFile(xmlFile);
  };

  const handleAnalisarChave = () => {
    const chaveLimpa = chaveInput.toUpperCase().replace(/\s/g, '');
    if(!/^[0-9]{6}[A-Z0-9]{12}[0-9]{26}$/.test(chaveLimpa)) {
      setError({ title: "Chave Inválida", message: "A chave de acesso deve conter exatamente 44 caracteres." });
      return;
    }
    
    setError(null);
    const sum = [...chaveLimpa.slice(0,43)].reverse().reduce((acc,c,i)=>acc+(c.charCodeAt(0)-48)*(2+i%8),0);
    const digit = 11-sum%11;
    if ((digit>=10?0:digit)!==Number(chaveLimpa[43]) || !['55','65'].includes(chaveLimpa.slice(20,22)) || !/^(0[1-9]|1[0-2])$/.test(chaveLimpa.slice(4,6))) {
      setError({title:'Chave inválida',message:'Confira o mês, o modelo e o dígito verificador da chave.'});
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
  <div className="w-full max-w-none min-w-0 mx-0 h-[calc(100dvh-5.5rem)] overflow-y-auto overscroll-contain space-y-6 px-1 sm:px-2 pb-12 animate-in fade-in duration-500">
      
      {/* {view !== 'menu' && (
        <div className="fixed top-20 left-6 z-40">
          <button
            type="button"
            onClick={resetarApp}
            className="flex items-center gap-2 px-3 py-2 rounded-lg text-sm font-semibold text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
          >
            <ArrowLeft className="h-4 w-4" />
            Voltar
          </button>
        </div>
      )} */}

      {/* ==========================================================
    ESCOLHA DO MODO
========================================================== */}

{view !== 'menu' && view !== 'batch' && view !== 'nfe' && (
  <div className="w-50 flex items-center gap-3">
    <button
      type="button"
      onClick={resetarApp}
      title="Voltar"
      aria-label="Voltar"
      className="
        flex h-9 w-9 shrink-0
        items-center justify-center
        rounded-lg
        border border-slate-300
        bg-white
        text-slate-500
        shadow-sm
        transition-all
        hover:border-[#175676]/60
        hover:bg-[#175676]/5
        hover:text-[#175676]
        dark:border-slate-700
        dark:bg-slate-800
        dark:text-slate-400
        dark:hover:border-[#F2C94C]/60
        dark:hover:bg-[#F2C94C]/5
        dark:hover:text-[#F2C94C]
      "
    >
      <ArrowLeft className="h-4 w-4" />
    </button>

    <FileCode className="h-6 w-6 shrink-0 text-[#175676] dark:text-[#F2C94C]" />

    <h2 className="text-2xl font-black text-slate-800 dark:text-slate-100">
      Leitura individual de NF-e
    </h2>
  </div>
)}

{view === 'menu' && (

  <div className="max-w-4xl mx-auto animate-in slide-in-from-bottom-4">

    <div className="text-center mb-8">

      <h2 className="text-2xl font-black text-slate-800 dark:text-slate-100">
        Leitor de NF-e
      </h2>

      <p className="text-sm text-slate-500 dark:text-slate-400 mt-2">
        Escolha como deseja trabalhar com os documentos fiscais.
      </p>

    </div>


    <div className="grid grid-cols-1 md:grid-cols-2 gap-5">

      {/* ====================================================
          LEITURA INDIVIDUAL
      ==================================================== */}

      <button
        type="button"
        onClick={() => setView('upload')}
        className="group text-left bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-sm hover:shadow-md hover:border-[#175676]/50 dark:hover:border-[#F2C94C]/50 transition-all p-6"
      >

        <div className="h-14 w-14 rounded-xl bg-[#175676]/10 dark:bg-[#F2C94C]/10 flex items-center justify-center mb-5 group-hover:scale-105 transition-transform">

          <FileCode className="h-7 w-7 text-[#175676] dark:text-[#F2C94C]" />

        </div>


        <h3 className="text-lg font-bold text-slate-800 dark:text-slate-100">
          Leitura individual
        </h3>


        <p className="text-sm text-slate-500 dark:text-slate-400 mt-2 leading-relaxed">
          Consulte uma NF-e individualmente através do XML, texto ou chave de acesso.
        </p>


        <div className="mt-5 flex items-center gap-2 text-sm font-bold text-[#175676] dark:text-[#F2C94C]">

          Abrir leitor

          <ArrowRight className="h-4 w-4 group-hover:translate-x-1 transition-transform" />

        </div>

      </button>


      {/* ====================================================
          ANÁLISE EM LOTE
      ==================================================== */}

      <button
        type="button"
        onClick={() => setView('batch')}
        className="group text-left bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-sm hover:shadow-md hover:border-[#1FA697]/50 dark:hover:border-[#F2C94C]/50 transition-all p-6"
      >

        <div className="h-14 w-14 rounded-xl bg-[#1FA697]/10 dark:bg-[#F2C94C]/10 flex items-center justify-center mb-5 group-hover:scale-105 transition-transform">

          <PackageOpen className="h-7 w-7 text-[#1FA697] dark:text-[#F2C94C]" />

        </div>


        <h3 className="text-lg font-bold text-slate-800 dark:text-slate-100">
          Análise em lote
        </h3>


        <p className="text-sm text-slate-500 dark:text-slate-400 mt-2 leading-relaxed">
          Analise várias NF-es de um ZIP, agrupando e calculando valores de forma personalizada.
        </p>


        <div className="mt-5 flex items-center gap-2 text-sm font-bold text-[#1FA697] dark:text-[#F2C94C]">

          Analisar lote

          <ArrowRight className="h-4 w-4 group-hover:translate-x-1 transition-transform" />

        </div>

      </button>

    </div>


    <div className="mt-6 bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700 rounded-xl p-4">

      <div className="flex items-start gap-3">

        <Info className="h-5 w-5 text-slate-400 shrink-0 mt-0.5" />

        <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">

          A leitura individual mostra o detalhamento completo de uma nota.
          A análise em lote é indicada para consolidações, conferências,
          agrupamentos fiscais e análises de grandes volumes de XMLs.

        </p>

      </div>

    </div>

  </div>
)}

      {view === 'upload' && (
  <div className="w-full max-w-none min-w-0 animate-in slide-in-from-bottom-4">
              <div 
            className={`transition-all duration-300 bg-white dark:bg-slate-800 p-12 rounded-t-2xl shadow-sm border-2 border-b-0 border-dashed text-center relative group cursor-pointer overflow-hidden ${isDragging ? 'border-[#1FA697] bg-[#1FA697]/10 dark:bg-[#F2C94C]/10 dark:border-[#F2C94C] scale-[1.02]' : 'border-slate-200 dark:border-slate-700'}`}
            onDragOver={(e) => { e.preventDefault(); setIsDragging(true); }}
            onDragEnter={(e) => { e.preventDefault(); setIsDragging(true); }}
            onDragLeave={(e) => { e.preventDefault(); setIsDragging(false); }}
            onDrop={(e) => { e.preventDefault(); setIsDragging(false); handleFileUpload(e.dataTransfer.files[0]); }}
          >
            <input type="file" accept=".xml,application/xml,text/xml" disabled={isProcessingXml} onChange={(e) => handleFileUpload(e.target.files[0])} className="absolute inset-0 w-full h-full opacity-0 cursor-pointer z-10 disabled:cursor-not-allowed" />
            <div className="flex flex-col items-center justify-center space-y-4 pointer-events-none">
              <div className={`h-16 w-16 rounded-2xl flex items-center justify-center transition-all duration-300 ${isDragging ? 'bg-[#1FA697]/20 text-[#1FA697] dark:text-[#F2C94C] scale-110' : 'bg-[#175676]/10 dark:bg-[#F2C94C]/10 text-[#175676] dark:text-[#F2C94C]'}`}>
                {isProcessingXml ? (
                  <LoadingIndicator size="lg" tone="inherit" label="Processando NF-e" />
                ) : (
                  <UploadCloud className="h-8 w-8" />
                )}
              </div>
              <div>
                <h3 className="text-xl font-semibold text-slate-800 dark:text-slate-100 transition-colors duration-300">{isProcessingXml ? "Processando XML..." : isDragging ? "Solte o ficheiro agora!" : "Importar arquivo XML"}</h3>
                <p className="text-sm text-slate-500 dark:text-slate-400 mt-1 transition-colors duration-300">{isProcessingXml ? "Aguarde enquanto o serviço fiscal interpreta e normaliza a NF-e." : isDragging ? "Iremos processar o seu XML instantaneamente." : "Arraste e solte o ficheiro da NF-e aqui para consultar."}</p>
              </div>
            </div>
          </div>

          <div className="bg-slate-100 dark:bg-slate-900/50 p-8 rounded-b-2xl shadow-sm border-2 border-slate-200 dark:border-slate-700 border-t-0 flex flex-col gap-6">
            <div>
              <h3 className="text-sm font-semibold text-slate-700 dark:text-slate-300 mb-3 flex items-center gap-2">
                <Code className="h-4 w-4" /> Ou cole o texto do XML
              </h3>
              <div className="flex flex-col gap-2">
                <textarea value={xmlText} onChange={e => setXmlText(e.target.value)} rows="3" placeholder="Cole todo o conteúdo do XML aqui..." className="w-full px-4 py-3 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-600 rounded-lg text-sm font-mono dark:text-slate-200 focus:ring-2 focus:ring-[#175676] dark:focus:ring-[#F2C94C] outline-none transition-shadow resize-y"></textarea>
                <div className="flex justify-end">
                  <button
                    onClick={handleAnalisarTextoXML}
                    disabled={isProcessingXml}
                    className="bg-[#175676] dark:bg-[#F2C94C] hover:opacity-90 text-white dark:text-slate-900 font-bold px-6 py-2.5 rounded-lg text-sm transition-opacity flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    {isProcessingXml ? (
                      <>
                        <LoadingIndicator size="sm" tone="inherit" label="Processando NF-e" />
                        Processando...
                      </>
                    ) : (
                      <>
                        Processar Texto <FileCode className="h-4 w-4" />
                      </>
                    )}
                  </button>
                </div>
              </div>
            </div>

            <div className="border-t border-slate-200 dark:border-slate-700 pt-6">
              <h3 className="text-sm font-semibold text-slate-700 dark:text-slate-300 mb-3 flex items-center gap-2">
                <Search className="h-4 w-4" /> Ou analise pela Chave de Acesso
              </h3>
              <div className="flex flex-col sm:flex-row gap-2">
                <input value={chaveInput} onChange={e => setChaveInput(e.target.value)} type="text" maxLength="64" placeholder="Cole os 44 caracteres da chave aqui..." className="flex-1 px-4 py-3 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-600 rounded-lg text-sm font-mono dark:text-white focus:ring-2 focus:ring-[#175676] dark:focus:ring-[#F2C94C] outline-none transition-shadow" />
                <button onClick={handleAnalisarChave} className="bg-[#175676] dark:bg-[#F2C94C] hover:opacity-90 text-white dark:text-slate-900 font-bold px-6 py-3 rounded-lg text-sm transition-opacity flex items-center justify-center gap-2">
                  Decodificar <ArrowRight className="h-4 w-4" />
                </button>
              </div>
            </div>
          </div>
          
          {error && (
            <div className="mt-4 p-4 bg-red-50 dark:bg-red-900/20 text-red-700 dark:text-red-400 border border-red-200 dark:border-red-800/50 rounded-xl flex items-start gap-3 animate-in fade-in">
              <AlertCircle className="h-5 w-5 shrink-0 mt-0.5" />
              <div>
                <h4 className="font-bold">{error.title}</h4>
                <p className="text-sm mt-1">{error.message}</p>
              </div>
            </div>
          )}
        </div>
      )}


{view === 'batch' && (

  <div className="w-full min-w-0">
    <BatchNfeAnalyzer onBack={resetarApp} />
  </div>


)}

      {/* VIEW: APENAS CHAVE DE ACESSO */}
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

      {view==='nfe'&&nfeData&&<Reader note={nfeData} back={resetarApp}/>}
    </div>
  )
}
