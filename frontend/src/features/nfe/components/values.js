import { createContext } from 'react';
export const Mode = createContext(false);
export const list = (v) => (v == null ? [] : Array.isArray(v) ? v : [v]);
export const at = (data, path) => path.split('/').reduce((o, k) => o?.[k], data);
export const pick = (o, keys) =>
  Object.fromEntries(
    keys
      .split(' ')
      .filter((k) => o?.[k] != null)
      .map((k) => [k, o[k]]),
  );
export const omit = (o, keys) =>
  Object.fromEntries(Object.entries(o || {}).filter(([k]) => !keys.split(' ').includes(k)));
export const labels = {
  mod: 'Modelo do documento',
  tpNF: 'Tipo de operação',
  finNFe: 'Finalidade da emissão',
  idDest: 'Destino da operação',
  indFinal: 'Consumidor final',
  indPres: 'Presença do comprador',
  indIntermed: 'Intermediação',
  cMunFG: 'Município do fato gerador',
  cMunFGIBS: 'Município do fato gerador do IBS',
  dhSaiEnt: 'Data de saída ou entrada',
  dSaiEnt: 'Data de saída ou entrada',
  dPrevEntrega: 'Previsão de entrega',
  tpAmb: 'Ambiente',
  tpEmis: 'Tipo de emissão',
  procEmi: 'Processo de emissão',
  verProc: 'Versão do emissor',
  cUF: 'Código da UF',
  cNF: 'Código numérico',
  cDV: 'Dígito verificador',
  tpImp: 'Formato do DANFE',
  indPag: 'Indicador de pagamento',
  vPag: 'Valor pago',
  tPag: 'Meio de pagamento',
  indIEDest: 'Indicador de inscrição estadual',
  CRT: 'Regime tributário',
  UF: 'UF',
  CEP: 'CEP',
  CNPJ: 'CNPJ',
  CPF: 'CPF',
  cStat: 'Código da situação',
  xMotivo: 'Motivo da situação',
  nProt: 'Protocolo',
  dhRecbto: 'Data de recebimento',
  verAplic: 'Versão do autorizador',
  vIPIDevol: 'IPI devolvido',
  indTot: 'Compõe o total da nota',
  cProd: 'Código do produto',
  xProd: 'Produto ou serviço',
  cEAN: 'GTIN comercial',
  cEANTrib: 'GTIN tributável',
  vUnCom: 'Valor unitário comercial',
  vUnTrib: 'Valor unitário tributável',
  qCom: 'Quantidade comercial',
  qTrib: 'Quantidade tributável',
  uCom: 'Unidade comercial',
  uTrib: 'Unidade tributável',
  nNF: 'Número',
  serie: 'Série',
  dhEmi: 'Emissão',
  xNome: 'Razão social',
  xFant: 'Nome fantasia',
  IE: 'Inscrição estadual',
  IM: 'Inscrição municipal',
  xLgr: 'Logradouro',
  nro: 'Número',
  xCpl: 'Complemento',
  xBairro: 'Bairro',
  xMun: 'Município',
  cMun: 'Código do município',
  xPais: 'País',
  cPais: 'Código do país',
  vNF: 'Valor total da NF-e',
  vNFTot: 'Total com IBS, CBS e IS',
  vProdLiqTot: 'Valor líquido sem tributos',
  vTotTrib: 'Tributos aproximados',
  vProd: 'Produtos e serviços',
  vDesc: 'Desconto',
  vFrete: 'Frete',
  vSeg: 'Seguro',
  vOutro: 'Outras despesas',
  vBC: 'Base de cálculo',
  vIBSUF: 'IBS estadual',
  vIBSMun: 'IBS municipal',
  vIBS: 'IBS total',
  vCBS: 'CBS',
  vBCIBSCBS: 'Base de cálculo do IBS e CBS',
  vICMS: 'ICMS',
  vST: 'ICMS ST',
  vIPI: 'IPI',
  vPIS: 'PIS',
  vCOFINS: 'COFINS',
  vISS: 'ISSQN',
  vServ: 'Serviços',
  infAdProd: 'Informações adicionais',
  tpRegimeIBSCBS: 'Regime de apuração do IBS e CBS',
};
const enums = {
  indTot: ['Não', 'Sim'],
  tpNF: ['Entrada', 'Saída'],
  mod: { 55: 'NF-e', 65: 'NFC-e' },
  tpAmb: { 1: 'Produção', 2: 'Homologação' },
  indFinal: ['Não', 'Sim'],
  idDest: { 1: 'Interna', 2: 'Interestadual', 3: 'Exterior' },
  finNFe: { 1: 'Normal', 2: 'Complementar', 3: 'Ajuste', 4: 'Devolução', 5: 'Crédito', 6: 'Débito' },
  CRT: {
    1: 'Simples Nacional',
    2: 'Simples Nacional com excesso de sublimite',
    3: 'Regime Normal',
    4: 'MEI',
  },
  indIEDest: { 1: 'Contribuinte do ICMS', 2: 'Contribuinte isento', 9: 'Não contribuinte' },
  tpRegimeIBSCBS: {
    1: 'Simples Nacional com opção pelo regime regular do IBS e CBS',
    2: 'Regime Normal com opção pendente pelo Simples sem regime regular',
    3: 'Regime Normal com opção pendente pelo Simples com excesso de sublimite sem regime regular',
    4: 'Regime Normal com opção pendente pelo Simples com regime regular',
  },
};
export function display(k, v) {
  if (v == null) return 'Não informado';
  if (v === '') return 'Valor inválido';
  if (Object.hasOwn(enums, k) && Object.hasOwn(enums[k], v)) return v + ' - ' + enums[k][v];
  if (/^\d{4}-\d\d-\d\d/.test(v))
    return v.slice(0, 10).split('-').reverse().join('/') + (v.length > 10 ? ' às ' + v.slice(11, 19) : '');
  if (/^[vpq][A-Z]/.test(k) && !['vPagCard', 'pGNVx'].includes(k)) {
    if (!/^-?\d+(\.\d+)?$/.test(v)) return 'Valor inválido';
    const [n, f] = String(v).split('.');
    return (
      (k.startsWith('v') ? 'R$ ' : '') +
      n.replace(/\B(?=(\d{3})+(?!\d))/g, '.') +
      (f ? ',' + f : '') +
      (k.startsWith('p') ? '%' : '')
    );
  }
  return String(v);
}
export const Layout = createContext(null);
export const Catalog = createContext({});
