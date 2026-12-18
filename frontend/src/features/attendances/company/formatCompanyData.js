import { maskCNPJ } from '../../../lib/cnpj.js';
const groups = [
  [
    'Geral',
    /^(cnpj$|razao_social|nome_fantasia|situacao_cadastral|descricao_situacao_cadastral|motivo|data_situacao_cadastral|data_inicio|porte|natureza|capital|identificador|descricao_identificador|codigo_porte|codigo_natureza)/,
  ],
  ['Fiscal', /simples|mei$|especial|regime_tributario|qualificacao/],
  ['Atividades', /cnae/],
  [
    'Endereço e contatos',
    /logradouro|^numero$|complemento|bairro|cep|municipio|^uf$|pais|telefone|email|fax/,
  ],
  ['Sócios', /^qsa$/],
  ['Outros', /.*/],
];
export const tabs = groups.map(([g]) => g);
export function section(k) {
  return groups.find(([, pattern]) => pattern.test(k))[0];
}
export function name(k) {
  if (Object.hasOwn(Object.prototype, k)) return k;
  return (
    {
      cnpj: 'CNPJ',
      razao_social: 'Razão social',
      situacao_cadastral: 'Situação cadastral',
      descricao_situacao_cadastral: 'Descrição da situação cadastral',
      data_inicio_atividade: 'Início das atividades',
      natureza_juridica: 'Natureza jurídica',
      qsa: 'Quadro de sócios e administradores',
      cnae_fiscal: 'CNAE principal',
      cnae_fiscal_descricao: 'Descrição do CNAE',
      cnaes_secundarios: 'CNAEs secundários',
      regime_tributario: 'Histórico de regime tributário',
      opcao_pelo_mei: 'Opção pelo MEI',
      opcao_pelo_simples: 'Opção pelo Simples Nacional',
      cep: 'CEP',
      uf: 'UF',
      municipio: 'Município',
      nome_socio: 'Nome do sócio',
      qualificacao_socio: 'Qualificação do sócio',
      data_entrada_sociedade: 'Entrada na sociedade',
    }[k] ?? k[0].toUpperCase() + k.slice(1).replaceAll('_', ' ')
  );
}
export function format(k, v) {
  if (v == null || v === '') return 'Não informado';
  if (typeof v === 'boolean') return v ? 'Sim' : 'Não';
  if (k === 'capital_social' && typeof v === 'number')
    return v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
  const s = String(v);
  if (k === 'cnpj') return maskCNPJ(s);
  if (k === 'cep') return s.replace(/^(\d{5})(\d{3})$/, '$1-$2');
  if (/telefone|fax/.test(k)) return s.replace(/^(\d{2})(\d{4,5})(\d{4})$/, '($1) $2-$3');
  if (k === 'cnae_fiscal' || (k === 'codigo' && s.length === 7))
    return s.replace(/^(\d{4})(\d)(\d{2})$/, '$1-$2/$3');
  return s.replace(/^(\d{4})-(\d\d)-(\d\d)$/, '$3/$2/$1');
}
