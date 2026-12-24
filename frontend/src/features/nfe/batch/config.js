import schema from '../catalog.json';
import { request } from '../../../lib/api';
export const titles = {
  numero: 'Número da nota',
  serie: 'Série',
  chave: 'Chave de acesso',
  arquivo: 'Arquivo',
  status: 'Situação',
  dataEmissao: 'Emissão',
  quantidadeItens: 'Quantidade de itens',
  diferenca: 'Diferença matemática',
  count: 'Quantidade',
};
export const options = Object.keys(titles).filter((k) => k !== 'count');
export const metrics = [];
for (const [parent, fields] of Object.entries(schema)) {
  for (const [key, field] of Object.entries(fields)) {
    const id = parent + '/' + key;
    if (field.group) continue;
    options.push(id);
    titles[id] = field.label + ' (' + key + ')';
    if (field.sum) metrics.push(id);
  }
}
export const prod = 'infNFe/det/prod/',
  tax = 'infNFe/det/imposto/',
  ibs = tax + 'IBSCBS/',
  total = 'infNFe/total/ICMSTot/';
export const columns = (scope) =>
  scope === 'item'
    ? ['numero', 'infNFe/det/@nItem', prod + 'xProd', prod + 'CFOP', prod + 'vProd']
    : ['numero', 'serie', 'status', 'dataEmissao', total + 'vNF'];
export function initial(scope = 'note') {
  return {
    name: '',
    scope,
    grouped: true,
    groups: scope === 'note' ? ['status'] : [prod + 'CFOP'],
    metrics: [scope === 'note' ? total + 'vNF' : prod + 'vProd'],
    columns: columns(scope),
    statuses: ['AUTORIZADA'],
    filters: [],
    logic: 'AND',
    sort: '',
    desc: false,
  };
}
const icms = 'infNFe/det/';
for (const [key, title] of Object.entries({
  cstCsosn: 'CST ou CSOSN',
  valorICMS: 'ICMS próprio',
  cstPIS: 'CST do PIS',
  valorPIS: 'Valor do PIS',
  cstCOFINS: 'CST da COFINS',
  valorCOFINS: 'Valor da COFINS',
})) {
  titles[icms + key] = title;
  options.push(icms + key);
  if (key.startsWith('valor')) metrics.push(icms + key);
}
const templates = [
  ['Resumo fiscal por CFOP', prod + 'CFOP'],
  ['ICMS por CST ou CSOSN', icms + 'cstCsosn', icms + 'valorICMS'],
  ['ICMS ST', 'status', total + 'vST', true],
  ['DIFAL por UF', 'infNFe/dest/enderDest/UF', total + 'vICMSUFDest', true],
  ['PIS e COFINS por CST', icms + 'cstPIS', icms + 'valorPIS'],
  ['IBS e CBS por classificação', ibs + 'cClassTrib', ibs + 'gIBSCBS/vIBS'],
  ['Conferência de alíquotas', ibs + 'gIBSCBS/gCBS/pCBS'],
  ['Simples Nacional', 'infNFe/emit/CRT', total + 'vNF', true],
  ['Imposto Seletivo', tax + 'IS/CSTIS', tax + 'IS/vIS'],
  ['NCM e CEST', prod + 'NCM'],
  ['Vendas por UF', 'infNFe/dest/enderDest/UF', total + 'vNF', true],
  ['Cancelamentos', 'status', total + 'vNF', true],
  ['IPI devolvido', 'status', total + 'vIPIDevol', true],
  ['Divergências matemáticas', 'diferenca'],
  ['Tags ausentes', prod + 'CEST'],
];
export const defaults = templates.map(([name, key, value, note], i) => {
  const m = { ...initial(note ? 'note' : 'item'), name, groups: [key], metrics: [value || prod + 'vProd'] };
  if (i === 4) {
    m.groups.push(icms + 'cstCOFINS');
    m.metrics.push(icms + 'valorCOFINS');
  }
  if (i === 5) m.metrics.push(ibs + 'gIBSCBS/gCBS/vCBS');
  if (i === 9) m.groups.push(prod + 'CEST');
  if (i === 11) m.statuses = ['CANCELADA'];
  if (i === 13 || i === 14)
    m.filters = [{ key, op: i === 13 ? 'eq' : 'missing', value: i === 13 ? 'Sim' : '' }];
  return m;
});
export async function call(action, data) {
  const response = await request(
    '/api/nfe/workspace/' + action,
    !data
      ? {}
      : data instanceof FormData
        ? { method: 'POST', body: data }
        : { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data) },
  );
  if (!response.ok)
    throw Error(
      (await response.json().catch(() => null))?.error || 'Não foi possível concluir a operação fiscal.',
    );
  if (action === 'export') {
    const name =
      response.headers.get('content-disposition')?.match(/filename="([^"]+)"/)?.[1] ||
      'analise.' + data.format;
    download(name, await response.blob());
    return;
  }
  return response.json();
}
export function download(name, blob) {
  const a = document.createElement('a');
  a.download = name;
  a.href = URL.createObjectURL(blob);
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}
