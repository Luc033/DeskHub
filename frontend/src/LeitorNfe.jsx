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
import BatchNfeAnalyzer from './BatchNfeAnalyzer';
// ================= DICIONÁRIOS E UTILITÁRIOS =================
const dicCST = {
  "00": "Tributada integralmente", "10": "Tributada e com cobrança do ICMS por ST", "20": "Com redução de base de cálculo",
  "30": "Isenta/não tributada e com cobrança de ICMS por ST", "40": "Isenta", "41": "Não tributada", "50": "Suspensão", "51": "Diferimento",
  "60": "ICMS cobrado anteriormente por ST", "70": "Com redução de base de cálculo e cobrança do ICMS por ST", "90": "Outras",
  "101": "Tributada pelo SN com permissão de crédito", "102": "Tributada pelo SN sem permissão de crédito", "103": "Isenção do ICMS no SN para faixa de receita",
  "201": "Tributada pelo SN com permissão de crédito e com cobrança do ICMS por ST", "202": "Tributada pelo SN sem permissão de crédito e com cobrança do ICMS por ST",
  "203": "Isenção do ICMS no SN para faixa de receita e cobrança de ICMS por ST", "300": "Imune", "400": "Não tributada pelo SN",
  "500": "ICMS cobrado anteriormente por ST", "900": "Outros"
};

const dicCFOPComuns = {
  "1101": "Compra para industrialização", "1102": "Compra para comercialização", "1202": "Devolução de venda de mercadoria adquirida de terceiros",
  "1403": "Compra para comercialização em operação com mercadoria sujeita a ST", "2101": "Compra p/ industrialização (fora do estado)", 
  "2102": "Compra p/ comercialização (fora do estado)", "5101": "Venda de produção do estabelecimento", "5102": "Venda de mercadoria adquirida de terceiros",
  "5405": "Venda de mercadoria sujeita a ST, na condição de substituído", "6101": "Venda de produção do estabelecimento (fora do estado)", 
  "6102": "Venda de mercadoria adquirida de terceiros (fora do estado)"
};

const obterDescricaoCST = (cst) => {
  if (!cst || cst === "-") return "Código CST/CSOSN não informado";
  return dicCST[cst] || "CST/CSOSN sem descrição cadastrada no sistema.";
};

const obterDescricaoCFOP = (cfop) => {
  if (!cfop || cfop === "-") return "CFOP não informado";
  if (dicCFOPComuns[cfop]) return dicCFOPComuns[cfop];
  const prefixo = cfop.charAt(0);
  if(prefixo === '1') return "Entrada ou aquisição de serviços dentro do Estado";
  if(prefixo === '2') return "Entrada ou aquisição de serviços de outros Estados";
  if(prefixo === '3') return "Entrada ou aquisição de serviços do Exterior";
  if(prefixo === '5') return "Saída ou prestação de serviços para o Estado";
  if(prefixo === '6') return "Saída ou prestação de serviços para outros Estados";
  if(prefixo === '7') return "Saída ou prestação de serviços para o Exterior";
  return "CFOP genérico sem descrição específica.";
};

const codigosUF = { '11': 'RO', '12': 'AC', '13': 'AM', '14': 'RR', '15': 'PA', '16': 'AP', '17': 'TO', '21': 'MA', '22': 'PI', '23': 'CE', '24': 'RN', '25': 'PB', '26': 'PE', '27': 'AL', '28': 'SE', '29': 'BA', '31': 'MG', '32': 'ES', '33': 'RJ', '35': 'SP', '41': 'PR', '42': 'SC', '43': 'RS', '50': 'MS', '51': 'MT', '52': 'GO', '53': 'DF' };
const codigosMod = { '55': 'NF-e', '65': 'NFC-e', '57': 'CT-e', '67': 'CT-e OS', '59': 'CF-e (SAT)' };
const tpEmissaoDict = { '1': 'Normal', '2': 'Contingência FS', '3': 'Contingência SCAN', '4': 'Contingência DPEC', '5': 'Contingência FSDA', '6': 'Contingência SVC-AN', '7': 'Contingência SVC-RS', '9': 'Contingência Offline' };

const formatarMoeda = (valor) => {
  if (!valor || isNaN(parseFloat(valor))) return "R$ 0,00";
  return new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(parseFloat(valor));
};

const formatarNumero = (valor) => {
  if (!valor || isNaN(parseFloat(valor))) return "0";
  return parseFloat(valor).toLocaleString('pt-BR', { maximumFractionDigits: 4 });
};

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

// ================= COMPONENTES DE CAIXAS =================
const InfoBox = ({ label, value, sub, tooltip }) => (
  <div className="bg-white dark:bg-slate-900 p-2 rounded border border-slate-200 dark:border-slate-700 min-w-[110px] flex-1">
    <span className="text-slate-400 dark:text-slate-500 block mb-0.5 uppercase tracking-wide text-[8px] font-bold">{label}</span>
    {tooltip ? (
      <strong className="text-slate-800 dark:text-slate-200 border-b border-dashed border-slate-400 hover:border-[#175676] dark:hover:border-[#F2C94C] cursor-help transition-colors" title={tooltip}>{value}</strong>
    ) : (
      <strong className="text-slate-800 dark:text-slate-200">{value}</strong>
    )}
    {sub && <span className="block text-[9px] text-slate-500 mt-0.5">{sub}</span>}
  </div>
);

const colorClasses = {
  amber: "bg-amber-50 dark:bg-amber-900/20 border-amber-200 dark:border-amber-700/50 text-amber-700 dark:text-amber-400",
  blue: "bg-blue-50 dark:bg-blue-900/20 border-blue-200 dark:border-blue-700/50 text-blue-700 dark:text-blue-400",
  emerald: "bg-emerald-50 dark:bg-emerald-900/20 border-emerald-200 dark:border-emerald-700/50 text-emerald-700 dark:text-emerald-400",
  indigo: "bg-indigo-50 dark:bg-indigo-900/20 border-indigo-200 dark:border-indigo-800/50 text-indigo-700 dark:text-indigo-400",
};
const labelClasses = {
  amber: "text-amber-600 dark:text-amber-500", blue: "text-blue-600 dark:text-blue-500",
  emerald: "text-emerald-600 dark:text-emerald-500", indigo: "text-indigo-600 dark:text-indigo-500",
};

const InfoBoxColor = ({ color, label, value, sub }) => (
  <div className={`p-2 rounded border min-w-[110px] flex-1 ${colorClasses[color]}`}>
    <span className={`block mb-0.5 uppercase tracking-wide text-[8px] font-bold ${labelClasses[color]}`}>{label}</span>
    <strong>{value}</strong>
    {sub && <span className="block text-[9px] opacity-70 mt-0.5">{sub}</span>}
  </div>
);

// ================= COMPONENTE PRINCIPAL =================
export default function LeitorNfe() {
  const [view, setView] = useState('menu');
  const [xmlText, setXmlText] = useState('');
  const [chaveInput, setChaveInput] = useState('');
  const [error, setError] = useState(null);
  const [isDragging, setIsDragging] = useState(false);
  const [isProcessingXml, setIsProcessingXml] = useState(false);
  
  const [nfeData, setNfeData] = useState(null);
  const [chaveData, setChaveData] = useState(null);
  
  const [activeTab, setActiveTab] = useState('gerais');
  const [expandedRows, setExpandedRows] = useState({});
  const [allExpanded, setAllExpanded] = useState(false);

  const resetarApp = () => {
    setView('menu');
    setXmlText('');
    setChaveInput('');
    setError(null);
    setNfeData(null);
    setChaveData(null);
    setActiveTab('gerais');
    setExpandedRows({});
    setAllExpanded(false);
  };

  const toNumber = (value) => {
    const number = Number(value);
    return Number.isFinite(number) ? number : 0;
  };

  const normalizarRespostaParaViewModel = (nfe) => {
    const produtos = (nfe.itens || []).map((item) => {
      const hasDifal =
        toNumber(item.baseDIFAL) > 0 ||
        toNumber(item.valorICMSDestino) > 0 ||
        toNumber(item.valorFCPUFDestino) > 0;

      return {
        item: item.item,
        cProd: item.codigoProduto,
        descricao: item.descricaoProduto,
        ean: item.ean,
        eanTributavel: item.eanTributavel,
        cest: item.cest,
        ncm: item.ncm,
        cBenef: item.cBenef,
        cfop: item.cfop,
        xPed: item.pedido,
        nItemPed: item.itemPedido,

        und: item.unidade,
        qtd: item.quantidade,
        vUn: item.valorUnitario,
        vTot: item.valorProduto,

        undTrib: item.unidadeTributavel,
        qtdTrib: item.quantidadeTributavel,
        vUnTrib: item.valorUnitarioTributavel,

        vDescItem: item.valorDesconto,
        vFreteItem: item.valorFrete,
        vSegItem: item.valorSeguro,
        vOutroItem: item.valorOutro,
        infAdProd: item.informacaoAdicional,

        origem: item.origemMercadoria,
        cst: item.cstCsosn || "-",
        cstICMS: item.cst,
        csosn: item.csosn,

        modBC: item.modalidadeBC,
        pICMS: item.aliquotaICMS,
        pRedBC: item.percentualReducaoBC,
        vBC_ICMS: item.baseICMS,
        vICMS: item.valorICMS,
        vICMSOp: item.valorICMSOperacao,
        pDif: item.percentualDiferimento,
        vICMSDif: item.valorICMSDiferido,
        vICMSDeson: item.valorICMSDesonerado,
        motDesICMS: item.motivoDesoneracao,

        modBCST: item.modalidadeBCST,
        pMVAST: item.percentualMVA,
        pRedBCST: item.percentualReducaoBCST,
        pICMSST: item.aliquotaICMSST,
        vBC_ICMSST: item.baseICMSST,
        vICMSST: item.valorICMSST,

        vBCSTRet: item.baseICMSSTRetido,
        pST: item.aliquotaICMSSTRetido,
        vICMSSubstituto: item.valorICMSSubstituto,
        vICMSSTRet: item.valorICMSSTRetido,

        vBCFCP: item.baseFCP,
        pFCPNormal: item.aliquotaFCP,
        vFCPNormal: item.valorFCP,

        vBCFCPST: item.baseFCPST,
        pFCPST: item.aliquotaFCPST,
        vFCPST: item.valorFCPST,

        vBCFCPSTRet: item.baseFCPSTRetido,
        pFCPSTRet: item.aliquotaFCPSTRetido,
        vFCPSTRet: item.valorFCPSTRetido,

        pRedBCEfet: item.percentualReducaoBCEfetiva,
        vBCEfet: item.baseICMSEfetivo,
        pICMSEfet: item.aliquotaICMSEfetivo,
        vICMSEfet: item.valorICMSEfetivo,

        pCredSN: item.aliquotaCreditoSN,
        vCredICMSSN: item.valorCreditoSN,

        hasDifal,
        vBCUFDest: item.baseDIFAL,
        vBCFCPUFDest: item.baseFCPUFDestino,
        pFCPUFDest: item.aliquotaFCPUFDestino,
        vFCPUFDest: item.valorFCPUFDestino,
        pICMSUFDest: item.aliquotaDestino,
        pICMSInter: item.aliquotaInterestadual,
        pICMSInterPart: item.percentualPartilhaDestino,
        vICMSUFDest: item.valorICMSDestino,
        vICMSUFRemet: item.valorICMSRemetente,

        cstIPI: item.cstIPI,
        cEnqIPI: item.codigoEnquadramentoIPI,
        pIPI: item.aliquotaIPI,
        vBC_IPI: item.baseIPI,
        vIPI: item.valorIPI,

        cstPIS: item.cstPIS,
        pPIS: item.aliquotaPIS,
        vBC_PIS: item.basePIS,
        vPIS: item.valorPIS,

        cstCOFINS: item.cstCOFINS,
        pCOFINS: item.aliquotaCOFINS,
        vBC_COFINS: item.baseCOFINS,
        vCOFINS: item.valorCOFINS,

        vBC_II: item.baseII,
        vDespAdu: item.despesasAduaneiras,
        vII: item.valorII,
        vIOF: item.valorIOF,

        vBC_ISSQN: item.baseISSQN,
        vAliq_ISSQN: item.aliquotaISSQN,
        vISSQN: item.valorISSQN,
        cListServ: item.codigoListaServico,

        cstIBSCBS: item.cstIBSCBS,
        cClassTrib: item.classificacaoTributariaIBSCBS,
        pIBS: item.aliquotaIBSUF,
        pIBSMun: item.aliquotaIBSMunicipio,
        pCBS: item.aliquotaCBS,
        vBC_IBSCBS: item.baseIBSCBS,
        vIBS: item.valorIBS,
        vCBS: item.valorCBS,

        vTotTribItem: item.valorTributosAproximados,
      };
    });

    const vBCISS = toNumber(nfe.vBCISSQN);
    const vISS = toNumber(nfe.vISSQN);

    const globalAliqISSQN =
      vBCISS > 0 && vISS > 0
        ? (vISS / vBCISS) * 100
        : 0;

    const totFCP =
      toNumber(nfe.vFCP) +
      toNumber(nfe.vFCPST) +
      toNumber(nfe.vFCPUFDest);

    return {
      tipo: "NFE",
      chave: nfe.chave,
      statusTipo: nfe.status,
      cStat: nfe.cStat,
      xMotivo: nfe.motivoStatus,

      numero: nfe.numero,
      serie: nfe.serie,
      modelo: nfe.modelo,
      dataEmissaoRaw: nfe.dataEmissao,
      dataSaidaEntrada: nfe.dataSaidaEntrada,
      natOp: nfe.naturezaOperacao,
      tipoOperacao: nfe.tipoOperacao,
      finalidade: nfe.finalidade,
      destinoOperacao: nfe.destinoOperacao,
      tipoEmissao: nfe.tipoEmissao,
      ambiente: nfe.ambiente,
      consumidorFinal: nfe.consumidorFinal,
      presencaComprador: nfe.presencaComprador,

      numeroProtocolo: nfe.numeroProtocolo,
      dataRecebimento: nfe.dataRecebimento,

      infCpl:
        nfe.informacaoComplementarFormatada ||
        "Nenhuma informação complementar registrada na nota.",

      emitNome: nfe.emitenteNome,
      emitFantasia: nfe.emitenteFantasia,
      emitCNPJ: nfe.emitenteDocumento,
      emitIE: nfe.emitenteIE,
      emitEmail: nfe.emitenteEmail,
      emitEnd: nfe.emitenteEndereco || "Endereço não informado.",

      destNome: nfe.destinatarioNome,
      destDoc: formatarDocumento(nfe.destinatarioDocumento) || "N/A",
      destIE: nfe.destinatarioIE,
      destEmail: nfe.destinatarioEmail,
      destEnd: nfe.destinatarioEndereco || "Endereço não informado.",

      vNF: nfe.vNF,
      totProd: nfe.vProd,
      totServ: nfe.vServ,
      totDesc: nfe.vDesc,
      totFrete: nfe.vFrete,
      totSeg: nfe.vSeg,
      totOutro: nfe.vOutro,
      totTribAprox: nfe.vTotTrib,

      totBC_ICMS: nfe.vBC,
      totICMS: nfe.vICMS,
      totBC_ICMS_ST: nfe.vBCST,
      totICMS_ST: nfe.vST,
      totBC_ICMSDif: nfe.baseICMSDiferidoTotalItens,
      totICMSDif: nfe.valorICMSDiferidoTotalItens,
      totICMSDeson: nfe.vICMSDeson,
      totCredSN: nfe.creditoSNTotalItens,

      totFCP: totFCP.toFixed(2),
      totFCPNormal: nfe.vFCP,
      totFCPST: nfe.vFCPST,
      totFCPSTRet: nfe.vFCPSTRet,
      totFCPUFDest: nfe.vFCPUFDest,

      totDIFAL: nfe.vICMSUFDest,

      vBC_ISSQNTot: nfe.vBCISSQN,
      vISSQNTot: nfe.vISSQN,
      globalAliqISSQN,

      totBC_PIS: nfe.basePISTotalItens,
      totBC_COFINS: nfe.baseCOFINSTotalItens,
      totIPI: nfe.vIPI,
      totII: nfe.vII,
      totPIS: nfe.vPIS,
      totCOFINS: nfe.vCOFINS,

      totIBS: nfe.vIBS,
      totCBS: nfe.vCBS,

      pagamentos: (nfe.pagamentos || []).map((pagamento) => ({
        ...pagamento,
        valor: pagamento.valorPagamento,
      })),
      valorTroco: nfe.valorTroco,
      transporte: nfe.transporte || null,

      produtos,
    };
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
          tipo: "CANCELAMENTO",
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

      setNfeData(
        normalizarRespostaParaViewModel(data.nfe),
      );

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
    const chaveLimpa = chaveInput.replace(/\D/g, '');
    if(chaveLimpa.length !== 44) {
      setError({ title: "Chave Inválida", message: "A chave de acesso deve conter exatamente 44 números." });
      return;
    }
    
    setError(null);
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
      cnpj: formatarDocumento(cnpj),
      mod: codigosMod[mod] ? `${codigosMod[mod]} (${mod})` : `Documento ${mod}`,
      serie: serie.toString(),
      nnf: nnf.toString(),
      tpEmis: tpEmissaoDict[tpEmis] || `Tipo ${tpEmis}`
    });
    setView('chave');
  };

  const toggleTaxRow = (idx) => {
    setExpandedRows(prev => ({ ...prev, [idx]: !prev[idx] }));
  };

  const toggleAllTaxes = () => {
    const newExpanded = !allExpanded;
    setAllExpanded(newExpanded);
    if (nfeData && nfeData.produtos) {
      const newRows = {};
      if (newExpanded) {
        nfeData.produtos.forEach((_, i) => newRows[i] = true);
      }
      setExpandedRows(newRows);
    }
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

{view !== 'menu' && view !== 'batch' && (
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
                <input value={chaveInput} onChange={e => setChaveInput(e.target.value)} type="text" maxLength="44" placeholder="Cole os 44 dígitos da chave aqui..." className="flex-1 px-4 py-3 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-600 rounded-lg text-sm font-mono dark:text-white focus:ring-2 focus:ring-[#175676] dark:focus:ring-[#F2C94C] outline-none transition-shadow" />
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
                A chave permite apenas a decodificação das informações contidas nos 44 dígitos.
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
              <h2 className="text-xl font-bold">Comprovante de Cancelamento</h2>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-2">
              <div>
                  <p className="text-sm font-bold text-slate-500 dark:text-slate-400 mb-1">Chave de Acesso</p>
                  <p className="font-mono text-sm sm:text-base font-semibold text-slate-800 dark:text-slate-200 break-all">{formatarChave(nfeData.chave)}</p>
              </div>
              <div></div>
              <div>
                  <p className="text-sm font-bold text-slate-500 dark:text-slate-400 mb-1">Data e Hora do Cancelamento</p>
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

      {/* VIEW: XML COMPLETO */}
      {view === 'nfe' && nfeData && (
        <div className="space-y-6 animate-in fade-in">
          
          <div className="bg-white dark:bg-slate-800 p-4 sm:px-6 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
            <div>
              <p className="text-xs font-bold text-slate-400 dark:text-slate-500 uppercase tracking-wider mb-1">Chave de Acesso da NF-e</p>
              <p className="font-mono text-[13px] sm:text-base text-slate-800 dark:text-slate-200 break-all select-all font-semibold">{formatarChave(nfeData.chave)}</p>
            </div>
            <div className="shrink-0 flex items-center gap-2">
              {nfeData.statusTipo === 'AUTORIZADA' && (
                <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-sm font-bold bg-[#1FA697]/10 dark:bg-[#1FA697]/20 text-[#13665c] dark:text-[#1FA697] border border-[#1FA697]/20" title={nfeData.xMotivo}>
                  <CheckCircle2 className="h-4 w-4" /> Autorizada
                </span>
              )}
              {nfeData.statusTipo === 'CANCELADA' && (
                <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-sm font-bold bg-red-50 dark:bg-red-900/30 text-red-600 dark:text-red-400 border border-red-200 dark:border-red-800/50" title={nfeData.xMotivo}>
                  <FileX2 className="h-4 w-4" /> Cancelada {nfeData.cStat ? `- ${nfeData.cStat}` : ''}
                </span>
              )}
              {nfeData.statusTipo === 'PENDENTE' && (
                <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-sm font-bold bg-amber-50 dark:bg-amber-900/30 text-amber-600 dark:text-amber-400 border border-amber-200 dark:border-amber-800/50" title="Sem protocolo SEFAZ">
                  <Clock className="h-4 w-4" /> Pendente
                </span>
              )}
              {(nfeData.statusTipo === 'REJEITADA' || nfeData.statusTipo === 'DENEGADA') && (
                <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-sm font-bold bg-red-50 dark:bg-red-900/30 text-red-600 dark:text-red-400 border border-red-200 dark:border-red-800/50" title={nfeData.xMotivo}>
                  <FileX2 className="h-4 w-4" /> {nfeData.statusTipo === 'DENEGADA' ? 'Denegada' : 'Rejeitada'} - {nfeData.cStat}
                </span>
              )}
            </div>
          </div>

          <div className="border-b border-slate-200 dark:border-slate-700 mb-6">
            <nav className="flex overflow-x-auto custom-scrollbar">
              <button onClick={() => setActiveTab('gerais')} className={`flex items-center gap-2 border-b-2 py-4 px-6 text-sm font-bold whitespace-nowrap outline-none transition-colors ${activeTab === 'gerais' ? 'border-[#175676] text-[#175676] dark:border-[#F2C94C] dark:text-[#F2C94C]' : 'border-transparent text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200'}`}><Info className="h-4 w-4" /> Dados da NF-e</button>
              <button onClick={() => setActiveTab('destinatario')} className={`flex items-center gap-2 border-b-2 py-4 px-6 text-sm font-bold whitespace-nowrap outline-none transition-colors ${activeTab === 'destinatario' ? 'border-[#175676] text-[#175676] dark:border-[#F2C94C] dark:text-[#F2C94C]' : 'border-transparent text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200'}`}><Users className="h-4 w-4" /> Partes</button>
              <button onClick={() => setActiveTab('totais')} className={`flex items-center gap-2 border-b-2 py-4 px-6 text-sm font-bold whitespace-nowrap outline-none transition-colors ${activeTab === 'totais' ? 'border-[#175676] text-[#175676] dark:border-[#F2C94C] dark:text-[#F2C94C]' : 'border-transparent text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200'}`}><Landmark className="h-4 w-4" /> Totais e Impostos</button>
              <button onClick={() => setActiveTab('itens')} className={`flex items-center gap-2 border-b-2 py-4 px-6 text-sm font-bold whitespace-nowrap outline-none transition-colors ${activeTab === 'itens' ? 'border-[#175676] text-[#175676] dark:border-[#F2C94C] dark:text-[#F2C94C]' : 'border-transparent text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200'}`}><List className="h-4 w-4" /> Detalhamento dos Itens</button>
            </nav>
          </div>

          {activeTab === 'gerais' && (
            <div className="space-y-6 animate-in fade-in">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div className="bg-white dark:bg-slate-800 p-5 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700">
                      <p className="text-[11px] font-bold text-slate-400 uppercase mb-1">Número / Série</p>
                      <p className="text-xl font-bold text-slate-800 dark:text-slate-100">{nfeData.numero} <span className="text-slate-400 dark:text-slate-500 text-sm font-normal">Série {nfeData.serie}</span></p>
                  </div>
                  <div className="bg-white dark:bg-slate-800 p-5 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700">
                      <p className="text-[11px] font-bold text-slate-400 uppercase mb-1">Data de Emissão</p>
                      <p className="text-xl font-bold text-slate-800 dark:text-slate-100">{formatarData(nfeData.dataEmissaoRaw)}</p>
                  </div>
                  <div className="bg-white dark:bg-slate-800 p-5 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700">
                      <p className="text-[11px] font-bold text-slate-400 uppercase mb-1">Natureza da Operação</p>
                      <p className="text-sm font-bold text-slate-800 dark:text-slate-200 uppercase mt-1 line-clamp-2">{nfeData.natOp || "N/A"}</p>
                  </div>
              </div>

              <div className="bg-white dark:bg-slate-800 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700 overflow-hidden">
                <div className="bg-slate-50 dark:bg-slate-800/50 border-b border-slate-200 dark:border-slate-700 px-5 py-3">
                  <h3 className="font-bold text-slate-800 dark:text-slate-200">Identificação e Protocolo</h3>
                </div>
                <div className="p-5 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
                  <InfoBox label="Modelo" value={nfeData.modelo || "N/A"} />
                  <InfoBox label="Tipo Operação" value={nfeData.tipoOperacao || "N/A"} sub={nfeData.tipoOperacao === "0" ? "Entrada" : nfeData.tipoOperacao === "1" ? "Saída" : undefined} />
                  <InfoBox label="Finalidade" value={nfeData.finalidade || "N/A"} />
                  <InfoBox label="Destino Operação" value={nfeData.destinoOperacao || "N/A"} />
                  <InfoBox label="Tipo Emissão" value={nfeData.tipoEmissao || "N/A"} />
                  <InfoBox label="Ambiente" value={nfeData.ambiente || "N/A"} sub={nfeData.ambiente === "1" ? "Produção" : nfeData.ambiente === "2" ? "Homologação" : undefined} />
                  <InfoBox label="Consumidor Final" value={nfeData.consumidorFinal || "N/A"} />
                  <InfoBox label="Presença Comprador" value={nfeData.presencaComprador || "N/A"} />
                  {nfeData.numeroProtocolo && (
                    <InfoBox label="Protocolo SEFAZ" value={nfeData.numeroProtocolo} sub={nfeData.dataRecebimento ? formatarData(nfeData.dataRecebimento) : undefined} />
                  )}
                  {nfeData.dataSaidaEntrada && (
                    <InfoBox label="Saída / Entrada" value={formatarData(nfeData.dataSaidaEntrada)} />
                  )}
                </div>
              </div>

              {(nfeData.pagamentos?.length > 0 || nfeData.transporte) && (
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                  {nfeData.pagamentos?.length > 0 && (
                    <div className="bg-white dark:bg-slate-800 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700 overflow-hidden">
                      <div className="bg-slate-50 dark:bg-slate-800/50 border-b border-slate-200 dark:border-slate-700 px-5 py-3">
                        <h3 className="font-bold text-slate-800 dark:text-slate-200">Pagamento</h3>
                      </div>
                      <div className="p-5 flex flex-wrap gap-2">
                        {nfeData.pagamentos.map((pagamento, index) => (
                          <InfoBox
                            key={`${pagamento.tipoPagamento}-${index}`}
                            label={`Forma ${pagamento.tipoPagamento || "N/A"}`}
                            value={formatarMoeda(pagamento.valor)}
                            sub={pagamento.indicadorPagamento ? `Indicador: ${pagamento.indicadorPagamento}` : undefined}
                          />
                        ))}
                        {parseFloat(nfeData.valorTroco || 0) > 0 && (
                          <InfoBox label="Troco" value={formatarMoeda(nfeData.valorTroco)} />
                        )}
                      </div>
                    </div>
                  )}

                  {nfeData.transporte && (
                    <div className="bg-white dark:bg-slate-800 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700 overflow-hidden">
                      <div className="bg-slate-50 dark:bg-slate-800/50 border-b border-slate-200 dark:border-slate-700 px-5 py-3">
                        <h3 className="font-bold text-slate-800 dark:text-slate-200">Transporte</h3>
                      </div>
                      <div className="p-5 grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <InfoBox label="Modalidade Frete" value={nfeData.transporte.modalidadeFrete || "N/A"} />
                        {nfeData.transporte.transportadoraNome && <InfoBox label="Transportadora" value={nfeData.transporte.transportadoraNome} />}
                        {nfeData.transporte.transportadoraDocumento && <InfoBox label="Documento" value={formatarDocumento(nfeData.transporte.transportadoraDocumento)} />}
                        {nfeData.transporte.placa && <InfoBox label="Veículo" value={nfeData.transporte.placa} sub={nfeData.transporte.ufVeiculo || undefined} />}
                      </div>
                    </div>
                  )}
                </div>
              )}

              <div className="bg-white dark:bg-slate-800 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700 overflow-hidden">
                  <div className="bg-slate-50 dark:bg-slate-800/50 border-b border-slate-200 dark:border-slate-700 px-5 py-3 flex items-center gap-2">
                      <MessageSquare className="h-5 w-5 text-slate-500" />
                      <h3 className="font-bold text-slate-800 dark:text-slate-200">Informações Complementares</h3>
                  </div>
                  <div className="p-5">
                      <p className="text-sm text-slate-600 dark:text-slate-300 whitespace-pre-wrap leading-relaxed">{nfeData.infCpl}</p>
                  </div>
              </div>
            </div>
          )}

          {activeTab === 'destinatario' && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 animate-in fade-in">
              <div className="bg-white dark:bg-slate-800 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700 overflow-hidden">
                  <div className="bg-slate-50 dark:bg-slate-800/50 border-b border-slate-200 dark:border-slate-700 px-5 py-3 flex items-center gap-2">
                      <Store className="h-5 w-5 text-slate-500" />
                      <h3 className="font-bold text-slate-800 dark:text-slate-200">Dados do Emitente</h3>
                  </div>
                  <div className="p-5 space-y-4">
                      <div>
                          <p className="text-[11px] font-bold text-slate-400 uppercase">Razão Social</p>
                          <p className="font-bold text-slate-800 dark:text-slate-100 mt-0.5 text-lg">{nfeData.emitNome}</p>
                          {nfeData.emitFantasia && nfeData.emitFantasia !== nfeData.emitNome && (
                            <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">{nfeData.emitFantasia}</p>
                          )}
                      </div>
                      <div className="grid grid-cols-2 gap-4">
                          <div>
                              <p className="text-[11px] font-bold text-slate-400 uppercase">CNPJ</p>
                              <p className="font-medium text-slate-700 dark:text-slate-300 mt-0.5">{formatarDocumento(nfeData.emitCNPJ)}</p>
                          </div>
                          <div>
                              <p className="text-[11px] font-bold text-slate-400 uppercase">Inscrição Estadual</p>
                              <p className="font-medium text-slate-700 dark:text-slate-300 mt-0.5">{nfeData.emitIE || "Isento"}</p>
                          </div>
                      </div>
                      <div className="pt-2 border-t border-slate-100 dark:border-slate-700">
                          <p className="text-[11px] font-bold text-slate-400 uppercase">Endereço Completo</p>
                          <p className="text-sm text-slate-700 dark:text-slate-300 mt-1">{nfeData.emitEnd}</p>
                      </div>
                      {nfeData.emitEmail && (
                        <div>
                          <p className="text-[11px] font-bold text-slate-400 uppercase">E-mail</p>
                          <p className="text-sm text-slate-700 dark:text-slate-300 mt-1 break-all">{nfeData.emitEmail}</p>
                        </div>
                      )}
                  </div>
              </div>
              <div className="bg-white dark:bg-slate-800 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700 overflow-hidden">
                  <div className="bg-slate-50 dark:bg-slate-800/50 border-b border-slate-200 dark:border-slate-700 px-5 py-3 flex items-center gap-2">
                      <User className="h-5 w-5 text-[#175676] dark:text-[#F2C94C]" />
                      <h3 className="font-bold text-slate-800 dark:text-slate-200">Dados do Destinatário</h3>
                  </div>
                  <div className="p-5 space-y-4">
                      <div>
                          <p className="text-[11px] font-bold text-slate-400 uppercase">Razão Social / Nome Completo</p>
                          <p className="font-bold text-slate-800 dark:text-slate-100 mt-0.5 text-lg">{nfeData.destNome || "Consumidor Final"}</p>
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div>
                            <p className="text-[11px] font-bold text-slate-400 uppercase">CPF / CNPJ</p>
                            <p className="font-medium text-slate-700 dark:text-slate-300 mt-0.5">{nfeData.destDoc}</p>
                        </div>
                        {nfeData.destIE && (
                          <div>
                            <p className="text-[11px] font-bold text-slate-400 uppercase">Inscrição Estadual</p>
                            <p className="font-medium text-slate-700 dark:text-slate-300 mt-0.5">{nfeData.destIE}</p>
                          </div>
                        )}
                      </div>
                      {nfeData.destEmail && (
                        <div>
                          <p className="text-[11px] font-bold text-slate-400 uppercase">E-mail</p>
                          <p className="text-sm text-slate-700 dark:text-slate-300 mt-1 break-all">{nfeData.destEmail}</p>
                        </div>
                      )}
                      <div className="pt-2 border-t border-slate-100 dark:border-slate-700">
                          <p className="text-[11px] font-bold text-slate-400 uppercase">Endereço Completo</p>
                          <p className="text-sm text-slate-700 dark:text-slate-300 mt-1">{nfeData.destEnd}</p>
                      </div>
                  </div>
              </div>
            </div>
          )}

          {activeTab === 'totais' && (
            <div className="space-y-6 animate-in fade-in">
              <div className="bg-[#1FA697] dark:bg-slate-800 p-6 rounded-xl shadow-sm border border-transparent dark:border-slate-700 flex flex-col md:flex-row items-start md:items-center justify-between gap-4 relative overflow-hidden text-white dark:text-slate-100">
                  <CircleDollarSign className="absolute -right-4 -top-10 h-48 w-48 text-white/20 dark:text-slate-600 opacity-30" />
                  <div className="relative z-10 w-full">
                      <p className="text-sm font-bold text-white/80 dark:text-[#F2C94C] uppercase tracking-wider">Valor Total da Nota Fiscal</p>
                      <p className="text-4xl font-black mt-1">{formatarMoeda(nfeData.vNF)}</p>
                  </div>
                  <div className="relative z-10 shrink-0 bg-black/10 dark:bg-slate-900/50 px-4 py-2 rounded-lg backdrop-blur-sm border border-transparent dark:border-slate-600">
                      <p className="text-xs font-bold text-white/90 dark:text-slate-300 uppercase tracking-wider text-center">Tributos Aprox. (Lei Transp.)</p>
                      <p className="text-xl font-bold text-white text-center mt-1">{formatarMoeda(nfeData.totTribAprox)}</p>
                  </div>
              </div>

              <div className="bg-white dark:bg-slate-800 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700 overflow-hidden">
                  <div className="bg-slate-50 dark:bg-slate-800/50 border-b border-slate-200 dark:border-slate-700 px-5 py-4">
                      <h3 className="font-bold text-slate-800 dark:text-slate-200 flex items-center gap-2">
                          <PieChart className="h-5 w-5 text-[#6A2C70] dark:text-[#F2C94C]" /> Resumo Global de Impostos e Valores
                      </h3>
                  </div>
                  
                  <div className="p-5 sm:p-6 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-y-6 gap-x-4">
                      
                      <div className="col-span-full mb-1">
                          <h4 className="text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase border-b border-slate-200 dark:border-slate-700 pb-1">Valores da Operação</h4>
                      </div>
                      <InfoBox label="Valor Produtos" value={formatarMoeda(nfeData.totProd)} />
                      <InfoBox label="Valor Serviços" value={formatarMoeda(nfeData.totServ)} />
                      <InfoBox label="Valor Frete" value={formatarMoeda(nfeData.totFrete)} />
                      <InfoBox label="Valor Seguro" value={formatarMoeda(nfeData.totSeg)} />
                      <InfoBox label="Outras Despesas" value={formatarMoeda(nfeData.totOutro)} />
                      
                      <div className="bg-red-50 dark:bg-red-900/10 p-2 rounded-lg border border-red-100 dark:border-red-900/30">
                          <p className="text-[10px] font-bold text-red-400 dark:text-red-500 uppercase flex items-center gap-1"><TrendingDown className="h-3 w-3" /> Desconto Total</p>
                          <p className="text-base font-bold text-red-600 dark:text-red-400 mt-0.5">{formatarMoeda(nfeData.totDesc)}</p>
                      </div>
                      <div className="bg-[#1FA697]/10 dark:bg-[#F2C94C]/10 p-2 rounded-lg border border-[#1FA697]/20 dark:border-[#F2C94C]/20 col-span-2">
                          <p className="text-[10px] font-bold text-[#1FA697] dark:text-[#F2C94C] uppercase flex items-center gap-1"><Tags className="h-3 w-3" /> Produtos Líquidos (C/ Desc.)</p>
                          <p className="text-lg font-black text-[#13665c] dark:text-[#F2C94C] mt-0.5">{formatarMoeda(parseFloat(nfeData.totProd) - parseFloat(nfeData.totDesc))}</p>
                      </div>

                      <div className="col-span-full mt-2 mb-1">
                          <h4 className="text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase border-b border-slate-200 dark:border-slate-700 pb-1">ICMS e Estaduais</h4>
                      </div>
                      <InfoBox label="Base ICMS" value={formatarMoeda(nfeData.totBC_ICMS)} />
                      <InfoBox label="Valor ICMS" value={formatarMoeda(nfeData.totICMS)} />
                      <InfoBox label="Base ICMS ST" value={formatarMoeda(nfeData.totBC_ICMS_ST)} />
                      <InfoBox label="Valor ICMS ST" value={formatarMoeda(nfeData.totICMS_ST)} />
                      <InfoBox label="Base ICMS Diferido" value={formatarMoeda(nfeData.totBC_ICMSDif)} />
                      <InfoBox label="Valor ICMS Diferido" value={formatarMoeda(nfeData.totICMSDif)} />
                      <InfoBox label="Val. ICMS Presumido / Deson." value={formatarMoeda(nfeData.totICMSDeson)} />
                      <InfoBox label="Valor Crédito SN" value={formatarMoeda(nfeData.totCredSN)} />
                      <InfoBox label="DIFAL (UF Destino)" value={formatarMoeda(nfeData.totDIFAL)} />
                      <InfoBox label="FCP Total" value={formatarMoeda(nfeData.totFCP)} />
                      {parseFloat(nfeData.totFCPNormal || 0) > 0 && <InfoBox label="FCP Próprio" value={formatarMoeda(nfeData.totFCPNormal)} />}
                      {parseFloat(nfeData.totFCPST || 0) > 0 && <InfoBox label="FCP ST" value={formatarMoeda(nfeData.totFCPST)} />}
                      {parseFloat(nfeData.totFCPSTRet || 0) > 0 && <InfoBox label="FCP ST Retido" value={formatarMoeda(nfeData.totFCPSTRet)} />}
                      {parseFloat(nfeData.totFCPUFDest || 0) > 0 && <InfoBox label="FCP UF Destino" value={formatarMoeda(nfeData.totFCPUFDest)} />}

                      {(parseFloat(nfeData.vBC_ISSQNTot) > 0 || parseFloat(nfeData.totServ) > 0) && (
                        <>
                          <div className="col-span-full mt-2 mb-1">
                              <h4 className="text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase border-b border-slate-200 dark:border-slate-700 pb-1">ISSQN (Serviços Municipais)</h4>
                          </div>
                          <InfoBox label="Base Cálculo ISSQN" value={formatarMoeda(nfeData.vBC_ISSQNTot)} />
                          <InfoBox label="ISSQN % (Média)" value={`${formatarNumero(nfeData.globalAliqISSQN)}%`} />
                          <InfoBox label="Valor ISSQN" value={formatarMoeda(nfeData.vISSQNTot)} />
                        </>
                      )}

                      <div className="col-span-full mt-2 mb-1">
                          <h4 className="text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase border-b border-slate-200 dark:border-slate-700 pb-1">Impostos Federais</h4>
                      </div>
                      <InfoBox label="Base PIS" value={formatarMoeda(nfeData.totBC_PIS)} />
                      <InfoBox label="Valor PIS" value={formatarMoeda(nfeData.totPIS)} />
                      <InfoBox label="Base COFINS" value={formatarMoeda(nfeData.totBC_COFINS)} />
                      <InfoBox label="Valor COFINS" value={formatarMoeda(nfeData.totCOFINS)} />
                      <InfoBox label="Valor do IPI" value={formatarMoeda(nfeData.totIPI)} />
                      <InfoBox label="Valor do II" value={formatarMoeda(nfeData.totII)} />

                      <div className="col-span-full mt-2 mb-1">
                          <h4 className="text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase border-b border-slate-200 dark:border-slate-700 pb-1">Reforma Tributária</h4>
                      </div>
                      <InfoBox label="IBS" value={formatarMoeda(nfeData.totIBS)} />
                      <InfoBox label="CBS" value={formatarMoeda(nfeData.totCBS)} />
                  </div>
              </div>
            </div>
          )}

          {activeTab === 'itens' && (
            <div className="bg-white dark:bg-slate-800 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700 overflow-hidden animate-in fade-in">
              <div className="bg-slate-50 dark:bg-slate-800/50 border-b border-slate-200 dark:border-slate-700 px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="flex items-center gap-2">
                      <List className="h-5 w-5 text-slate-500" />
                      <h3 className="font-bold text-slate-800 dark:text-slate-200">Lista de Produtos / Serviços</h3>
                  </div>
                  <div className="flex items-center gap-3 self-end sm:self-auto">
                      <button onClick={toggleAllTaxes} className="text-xs font-bold text-[#175676] dark:text-[#F2C94C] hover:text-opacity-80 bg-[#175676]/10 dark:bg-[#F2C94C]/10 px-3 py-1.5 rounded-lg transition-colors flex items-center gap-1.5">
                          {allExpanded ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />} 
                          {allExpanded ? 'Ocultar' : 'Mostrar'} Impostos / Adicionais
                      </button>
                      <span className="text-xs font-bold bg-slate-200 dark:bg-slate-700 text-slate-600 dark:text-slate-300 py-1 px-3 rounded-full">{nfeData.produtos.length} item(ns)</span>
                  </div>
              </div>
              
              <div className="overflow-x-auto max-h-[600px] overflow-y-auto">
                  <table className="w-full text-left border-collapse min-w-[1000px]">
                      <thead className="sticky top-0 bg-slate-50 dark:bg-slate-900 shadow-sm z-20">
                          <tr className="border-b border-slate-200 dark:border-slate-700 text-[11px] uppercase tracking-wider text-slate-500 dark:text-slate-400">
                              <th className="py-3 px-4 font-bold w-12 text-center">Nº</th>
                              <th className="py-3 px-4 font-bold text-center">Cód.</th>
                              <th className="py-3 px-4 font-bold">Produto / Serviço</th>
                              <th className="py-3 px-4 font-bold text-center">NCM</th>
                              <th className="py-3 px-4 font-bold text-center">UN</th>
                              <th className="py-3 px-4 font-bold text-right">Qtd</th>
                              <th className="py-3 px-4 font-bold text-right">V. Unitário</th>
                              <th className="py-3 px-4 font-bold text-right text-red-500 dark:text-red-400">Desc.</th>
                              <th className="py-3 px-4 font-bold text-right">V. Total</th>
                          </tr>
                      </thead>
                      <tbody className="text-sm text-slate-700 dark:text-slate-300">
                        {nfeData.produtos.map((prod, idx) => {
                          const valDesc = parseFloat(prod.vDescItem);
                          const valTotBruto = parseFloat(prod.vTot);
                          const valTotLiq = valTotBruto - valDesc;
                          const isExpanded = expandedRows[idx];

                          return (
                            <React.Fragment key={idx}>
                              <tr onClick={() => toggleTaxRow(idx)} title="Clique para exibir detalhes e impostos" className="hover:bg-[#175676]/5 dark:hover:bg-[#F2C94C]/10 transition-colors group cursor-pointer border-b border-slate-100 dark:border-slate-700">
                                <td className="py-4 px-4 text-center text-slate-400 font-mono text-xs">{prod.item}</td>
                                <td className="py-4 px-4 text-center text-slate-500 dark:text-slate-400 font-mono text-xs font-semibold">{prod.cProd}</td>
                                <td className="py-4 px-4 font-bold text-slate-800 dark:text-slate-200">
                                    {prod.descricao}
                                    {prod.xPed && <span className="block text-[10px] text-slate-400 dark:text-slate-500 font-normal mt-0.5 uppercase tracking-wide">Pedido: {prod.xPed}</span>}
                                </td>
                                <td className="py-4 px-4 text-center text-slate-500 dark:text-slate-400">{prod.ncm}</td>
                                <td className="py-4 px-4 text-center text-slate-500 dark:text-slate-400">{prod.und}</td>
                                <td className="py-4 px-4 text-right text-slate-700 dark:text-slate-300 font-medium">{formatarNumero(prod.qtd)}</td>
                                <td className="py-4 px-4 text-right text-slate-700 dark:text-slate-300">{formatarMoeda(prod.vUn)}</td>
                                <td className="py-4 px-4 text-right text-red-500 dark:text-red-400 font-medium">{valDesc > 0 ? formatarMoeda(valDesc) : '-'}</td>
                                <td className="py-4 px-4 text-right">
                                    <div className="flex items-center justify-end gap-3">
                                        {valDesc > 0 ? (
                                          <div className="flex flex-col items-end leading-tight">
                                              <span className="text-[10px] text-slate-400 line-through" title="Valor Bruto Sem Desconto">{formatarMoeda(valTotBruto)}</span>
                                              <span className="font-bold text-[#1FA697] dark:text-[#F2C94C]" title="Valor Final Com Desconto Aplicado">{formatarMoeda(valTotLiq)}</span>
                                          </div>
                                        ) : (
                                          <span className="font-bold text-[#1FA697] dark:text-[#F2C94C]">{formatarMoeda(valTotLiq)}</span>
                                        )}
                                        <div className="bg-slate-100 dark:bg-slate-700 p-1 rounded group-hover:bg-[#175676]/20 dark:group-hover:bg-[#F2C94C]/20 transition-colors">
                                            {isExpanded ? <ChevronUp className="h-4 w-4 text-slate-500 dark:text-slate-400" /> : <ChevronDown className="h-4 w-4 text-slate-500 dark:text-slate-400" />}
                                        </div>
                                    </div>
                                </td>
                              </tr>
                              {isExpanded && (
                                <tr>
                                  <td colSpan="9" className="px-4 pb-4 pt-0 border-b border-slate-200 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-900/20">
                                    <div className="flex flex-col gap-4 sm:ml-12 mt-3 mb-2 animate-in fade-in">
                                      
                                      <div>
                                        <h4 className="text-[10px] font-bold text-[#175676] dark:text-[#F2C94C] uppercase tracking-widest mb-2 border-b border-[#175676]/10 dark:border-slate-600 pb-1">
                                          <Percent className="w-3 h-3 inline mr-1 -mt-0.5" /> 
                                          {parseFloat(prod.vBC_ISSQN) > 0 || prod.cListServ ? 'ISSQN e Serviços' : 'ICMS, ST e Benefícios Fiscais'}
                                        </h4>
                                        <div className="flex flex-wrap gap-2 text-xs">
                                          <InfoBox label="CFOP / CST" value={`${prod.cfop} / ${prod.cst}`} tooltip={`${obterDescricaoCFOP(prod.cfop)} | ${obterDescricaoCST(prod.cst)}`} />
                                          {prod.origem !== undefined && prod.origem !== null && prod.origem !== '' && <InfoBox label="Origem Mercadoria" value={prod.origem} />}
                                          {prod.cest && <InfoBox label="CEST" value={prod.cest} />}
                                          {prod.cBenef && prod.cBenef !== 'SEM CBENEF' && <InfoBoxColor color="amber" label="Benefício (cBenef)" value={prod.cBenef} />}
                                          {prod.nItemPed && <InfoBox label="Item Pedido" value={prod.nItemPed} sub={prod.xPed ? `Pedido: ${prod.xPed}` : undefined} />}
                                          {(prod.undTrib || prod.qtdTrib || prod.vUnTrib) && (
                                            <InfoBox
                                              label="Unidade Tributável"
                                              value={`${formatarNumero(prod.qtdTrib || 0)} ${prod.undTrib || ''}`.trim()}
                                              sub={prod.vUnTrib ? `V. unitário: ${formatarMoeda(prod.vUnTrib)}` : undefined}
                                            />
                                          )}
                                          {prod.ean && prod.ean !== 'SEM GTIN' && <InfoBox label="GTIN / EAN" value={prod.ean} />}
                                          
                                          {parseFloat(prod.vBC_ISSQN) > 0 || parseFloat(prod.vISSQN) > 0 || prod.cListServ ? (
                                            <>
                                              <InfoBoxColor color="blue" label={`ISSQN (${formatarNumero(prod.vAliq_ISSQN)}%)`} value={formatarMoeda(prod.vISSQN)} sub={`BC: ${formatarMoeda(prod.vBC_ISSQN)}`} />
                                              <InfoBox label="Cód. Serviço LC 116" value={prod.cListServ || 'N/A'} />
                                            </>
                                          ) : (
                                            <>
                                              <InfoBox 
                                                label={`${parseFloat(prod.vICMSDif) > 0 ? 'ICMS Operação' : 'ICMS Efetivo'} (${formatarNumero(prod.pICMS)}%)`} 
                                                value={formatarMoeda(parseFloat(prod.vICMSDif) > 0 ? prod.vICMSOp : prod.vICMS)} 
                                                sub={parseFloat(prod.pRedBC) > 0 ? `BC: ${formatarMoeda(prod.vBC_ICMS)} | Redução BC: ${formatarNumero(prod.pRedBC)}%` : `BC: ${formatarMoeda(prod.vBC_ICMS)}`} 
                                              />
                                              {parseFloat(prod.vICMSDif) > 0 && (
                                                <>
                                                  <InfoBoxColor color="amber" label={`ICMS Diferido (${formatarNumero(prod.pDif)}%)`} value={formatarMoeda(prod.vICMSDif)} sub={`BC: ${formatarMoeda(prod.vBC_ICMS)}`} />
                                                  <InfoBoxColor color="emerald" label={`ICMS Cobrado (${formatarNumero(prod.pICMS)}%)`} value={formatarMoeda(prod.vICMS)} sub={`BC: ${formatarMoeda(prod.vBC_ICMS)}`} />
                                                </>
                                              )}
                                              {(parseFloat(prod.vBC_ICMSST) > 0 ||
                                                parseFloat(prod.vICMSST) > 0 ||
                                                parseFloat(prod.pMVAST) > 0 ||
                                                parseFloat(prod.pRedBCST) > 0) && (
                                                <>
                                                  <InfoBox
                                                    label={`ICMS ST (${formatarNumero(prod.pICMSST)}%)`}
                                                    value={formatarMoeda(prod.vICMSST)}
                                                    sub={`BC ST: ${formatarMoeda(prod.vBC_ICMSST)}`}
                                                  />
                                                  {prod.modBCST && (
                                                    <InfoBox
                                                      label="Modalidade BC ST"
                                                      value={prod.modBCST}
                                                    />
                                                  )}
                                                  {parseFloat(prod.pMVAST) > 0 && (
                                                    <InfoBoxColor
                                                      color="amber"
                                                      label="MVA ICMS ST"
                                                      value={`${formatarNumero(prod.pMVAST)}%`}
                                                    />
                                                  )}
                                                  {parseFloat(prod.pRedBCST) > 0 && (
                                                    <InfoBoxColor
                                                      color="amber"
                                                      label="Redução BC ST"
                                                      value={`${formatarNumero(prod.pRedBCST)}%`}
                                                    />
                                                  )}
                                                </>
                                              )}

                                              {(parseFloat(prod.vBCSTRet) > 0 ||
                                                parseFloat(prod.vICMSSTRet) > 0 ||
                                                parseFloat(prod.vICMSSubstituto) > 0) && (
                                                <>
                                                  <InfoBox
                                                    label={`ST Retido (${formatarNumero(prod.pST)}%)`}
                                                    value={formatarMoeda(prod.vICMSSTRet)}
                                                    sub={`BC ST retida: ${formatarMoeda(prod.vBCSTRet)}`}
                                                  />
                                                  {parseFloat(prod.vICMSSubstituto) > 0 && (
                                                    <InfoBox
                                                      label="ICMS Substituto"
                                                      value={formatarMoeda(prod.vICMSSubstituto)}
                                                    />
                                                  )}
                                                </>
                                              )}

                                              {parseFloat(prod.vFCPNormal) > 0 && (
                                                <InfoBox
                                                  label={`FCP (${formatarNumero(prod.pFCPNormal)}%)`}
                                                  value={formatarMoeda(prod.vFCPNormal)}
                                                  sub={`BC FCP: ${formatarMoeda(prod.vBCFCP)}`}
                                                />
                                              )}

                                              {parseFloat(prod.vFCPST) > 0 && (
                                                <InfoBox
                                                  label={`FCP ST (${formatarNumero(prod.pFCPST)}%)`}
                                                  value={formatarMoeda(prod.vFCPST)}
                                                  sub={`BC FCP ST: ${formatarMoeda(prod.vBCFCPST)}`}
                                                />
                                              )}

                                              {parseFloat(prod.vFCPSTRet) > 0 && (
                                                <InfoBox
                                                  label={`FCP ST Retido (${formatarNumero(prod.pFCPSTRet)}%)`}
                                                  value={formatarMoeda(prod.vFCPSTRet)}
                                                  sub={`BC FCP ST retida: ${formatarMoeda(prod.vBCFCPSTRet)}`}
                                                />
                                              )}

                                              {parseFloat(prod.vICMSDeson) > 0 && (
                                                <InfoBoxColor
                                                  color="amber"
                                                  label="ICMS Desonerado"
                                                  value={formatarMoeda(prod.vICMSDeson)}
                                                  sub={prod.motDesICMS ? `Motivo: ${prod.motDesICMS}` : undefined}
                                                />
                                              )}

                                              {parseFloat(prod.vCredICMSSN) > 0 && (
                                                <InfoBoxColor
                                                  color="emerald"
                                                  label={`Crédito SN (${formatarNumero(prod.pCredSN)}%)`}
                                                  value={formatarMoeda(prod.vCredICMSSN)}
                                                />
                                              )}

                                              {(parseFloat(prod.vBCEfet) > 0 ||
                                                parseFloat(prod.vICMSEfet) > 0) && (
                                                <InfoBox
                                                  label={`ICMS Efetivo (${formatarNumero(prod.pICMSEfet)}%)`}
                                                  value={formatarMoeda(prod.vICMSEfet)}
                                                  sub={`BC efetiva: ${formatarMoeda(prod.vBCEfet)} | Red.: ${formatarNumero(prod.pRedBCEfet)}%`}
                                                />
                                              )}
                                            </>
                                          )}
                                        </div>
                                      </div>

                                      {prod.hasDifal && (
                                        <div className="mt-4 bg-indigo-50 dark:bg-indigo-900/20 border border-indigo-200 dark:border-indigo-800/50 rounded-lg p-3">
                                          <span className="text-[9px] font-bold text-indigo-600 dark:text-indigo-400 uppercase tracking-widest mb-2 block"><Map className="w-3 h-3 inline mr-1 -mt-0.5" /> Partilha de ICMS (DIFAL) e FCP Destino</span>
                                          <div className="flex flex-wrap gap-2 text-xs">
                                            <InfoBoxColor color="indigo" label="Alíq. Interna / Interest." value={`${formatarNumero(prod.pICMSUFDest)}% / ${formatarNumero(prod.pICMSInter)}%`} sub={`Base: ${formatarMoeda(prod.vBCUFDest)}`} />
                                            <InfoBoxColor color="indigo" label={`FCP Dest. (${formatarNumero(prod.pFCPUFDest)}%)`} value={formatarMoeda(prod.vFCPUFDest)} sub={`Base: ${formatarMoeda(prod.vBCUFDest)}`} />
                                            <InfoBoxColor color="indigo" label={`Part. Dest. (${formatarNumero(prod.pICMSInterPart)}%)`} value={formatarMoeda(prod.vICMSUFDest)} sub="DIFAL UF Destino" />
                                            {parseFloat(prod.vICMSUFRemet) > 0 && <InfoBoxColor color="indigo" label="Part. Origem" value={formatarMoeda(prod.vICMSUFRemet)} sub="DIFAL UF Origem" />}
                                          </div>
                                        </div>
                                      )}

                                      <div>
                                        <h4 className="text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-widest mb-2 border-b border-slate-200 dark:border-slate-700 pb-1 mt-4"><Landmark className="w-3 h-3 inline mr-1 -mt-0.5" /> Impostos Federais</h4>
                                        <div className="flex flex-wrap gap-2 text-xs">
                                          <InfoBox label={`IPI (${formatarNumero(prod.pIPI)}%)`} value={formatarMoeda(prod.vIPI)} sub={`CST: ${prod.cstIPI || '-'} | BC: ${formatarMoeda(prod.vBC_IPI)}${prod.cEnqIPI ? ` | Enq.: ${prod.cEnqIPI}` : ''}`} />
                                          <InfoBox label={`PIS (${formatarNumero(prod.pPIS)}%)`} value={formatarMoeda(prod.vPIS)} sub={`CST: ${prod.cstPIS || '-'} | BC: ${formatarMoeda(prod.vBC_PIS)}`} />
                                          <InfoBox label={`COFINS (${formatarNumero(prod.pCOFINS)}%)`} value={formatarMoeda(prod.vCOFINS)} sub={`CST: ${prod.cstCOFINS || '-'} | BC: ${formatarMoeda(prod.vBC_COFINS)}`} />
                                          {(parseFloat(prod.vII || 0) > 0 || parseFloat(prod.vBC_II || 0) > 0) && (
                                            <InfoBox label="Imposto de Importação" value={formatarMoeda(prod.vII)} sub={`BC: ${formatarMoeda(prod.vBC_II)}${parseFloat(prod.vDespAdu || 0) > 0 ? ` | Desp. aduaneiras: ${formatarMoeda(prod.vDespAdu)}` : ''}`} />
                                          )}
                                          {parseFloat(prod.vIOF || 0) > 0 && <InfoBox label="IOF" value={formatarMoeda(prod.vIOF)} />}
                                        </div>
                                      </div>

                                      {(parseFloat(prod.vIBS) > 0 || parseFloat(prod.vCBS) > 0 || parseFloat(prod.vBC_IBSCBS) > 0) && (
                                        <div>
                                          <h4 className="text-[10px] font-bold text-emerald-600 dark:text-emerald-500 uppercase tracking-widest mb-2 border-b border-emerald-100 dark:border-emerald-800/30 pb-1 mt-4"><Receipt className="w-3 h-3 inline mr-1 -mt-0.5" /> Reforma Tributária</h4>
                                          <div className="flex flex-wrap gap-2 text-xs">
                                            <InfoBoxColor color="emerald" label={`IBS UF (${formatarNumero(prod.pIBS)}%)`} value={formatarMoeda(prod.vIBS)} sub={`BC: ${formatarMoeda(prod.vBC_IBSCBS)}`} />
                                            {parseFloat(prod.pIBSMun || 0) > 0 && <InfoBoxColor color="emerald" label="IBS Municipal %" value={`${formatarNumero(prod.pIBSMun)}%`} />}
                                            <InfoBoxColor color="emerald" label={`CBS (${formatarNumero(prod.pCBS)}%)`} value={formatarMoeda(prod.vCBS)} sub={`BC: ${formatarMoeda(prod.vBC_IBSCBS)}`} />
                                            {prod.cstIBSCBS && <InfoBox label="CST IBS/CBS" value={prod.cstIBSCBS} />}
                                            {prod.cClassTrib && <InfoBox label="Classificação Tributária" value={prod.cClassTrib} />}
                                          </div>
                                        </div>
                                      )}

                                      {(valDesc > 0 || prod.infAdProd || parseFloat(prod.vFreteItem) > 0 || parseFloat(prod.vSegItem) > 0 || parseFloat(prod.vOutroItem) > 0) && (
                                        <div>
                                          <h4 className="text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-widest mb-2 border-b border-slate-200 dark:border-slate-700 pb-1 mt-4"><Info className="w-3 h-3 inline mr-1 -mt-0.5" /> Outras Informações e Despesas do Item</h4>
                                          <div className="flex flex-col gap-2">
                                            <div className="flex flex-wrap gap-4 mb-2">
                                              {valDesc > 0 && <div className="flex items-center gap-2"><span className="text-red-500 dark:text-red-400 block uppercase tracking-wide text-[9px] font-bold">Desconto:</span><strong className="text-red-600 dark:text-red-400 text-xs">{formatarMoeda(valDesc)}</strong></div>}
                                              {parseFloat(prod.vFreteItem) > 0 && <div className="flex items-center gap-2"><span className="text-slate-500 dark:text-slate-400 block uppercase tracking-wide text-[9px] font-bold">Frete:</span><strong className="text-slate-800 dark:text-slate-200 text-xs">{formatarMoeda(prod.vFreteItem)}</strong></div>}
                                              {parseFloat(prod.vSegItem) > 0 && <div className="flex items-center gap-2"><span className="text-slate-500 dark:text-slate-400 block uppercase tracking-wide text-[9px] font-bold">Seguro:</span><strong className="text-slate-800 dark:text-slate-200 text-xs">{formatarMoeda(prod.vSegItem)}</strong></div>}
                                              {parseFloat(prod.vOutroItem) > 0 && <div className="flex items-center gap-2"><span className="text-slate-500 dark:text-slate-400 block uppercase tracking-wide text-[9px] font-bold">Outras Desp.:</span><strong className="text-slate-800 dark:text-slate-200 text-xs">{formatarMoeda(prod.vOutroItem)}</strong></div>}
                                            </div>
                                            {prod.infAdProd && <div className="flex items-start gap-2"><span className="text-slate-400 dark:text-slate-500 block uppercase tracking-wide text-[9px] font-bold mt-0.5 shrink-0">Info. Adicional:</span><span className="text-slate-800 dark:text-slate-300 text-xs whitespace-pre-wrap">{prod.infAdProd}</span></div>}
                                          </div>
                                        </div>
                                      )}

                                    </div>
                                  </td>
                                </tr>
                              )}
                            </React.Fragment>
                          );
                        })}
                      </tbody>
                  </table>
              </div>
            </div>
          )}

        </div>
      )}
    </div>
  );
}