export const fields = {
  clientName: 'Nome do cliente',
  tratativa: 'Tratativa final',
  descricao: 'Descrição',
  companyName: 'Razão social',
  cnpj: 'CNPJ',
  ticket: 'Número do ticket',
  notes: 'Anotações',
};
export const periods = {
  all: 'Todo o histórico',
  today: 'Hoje',
  yesterday: 'Ontem',
  quarter: 'Últimos 90 dias',
  current: 'Mês atual',
  previous: 'Mês anterior',
  year: 'Ano atual',
  week: 'Últimos 7 dias',
  month: 'Últimos 30 dias',
  custom: 'Personalizado',
};
export const modes = {
  smart: 'Inteligente',
  exact: 'Frase exata',
  all: 'Todas as palavras',
  any: 'Qualquer palavra',
};
export const sorts = {
  relevance: 'Relevância',
  recent: 'Mais recentes',
  old: 'Mais antigos',
};
export const statuses = { in_progress: 'Em progresso', finalized: 'Finalizado' };
export const types = { phone: 'Ligações', ticket: 'Tickets' };
export const defaults = {
  period: 'all',
  from: '',
  to: '',
  type: '',
  status: '',
  categories: [],
  cnpj: '',
  company: '',
  ticket: '',
  mode: 'smart',
  required: [],
  excluded: [],
  reference: 'openedAt',
  companyMatch: 'contains',
  cnpjMatch: 'exact',
  ticketMatch: 'exact',
  descriptionMatch: 'contains',
  description: '',
  number: '',
  dailyNumber: '',
  fields: Object.keys(fields).filter((k) => k !== 'notes'),
  sort: 'relevance',
};
export function chips(f) {
  return [
    [
      'period',
      'Período',
      f.period !== 'all' &&
        (f.reference === 'closedAt' ? 'Finalização · ' : 'Abertura · ') +
          (f.period === 'custom'
            ? [f.from, f.to].map((d) => (d ? d.split('-').reverse().join('/') : '…')).join(' – ')
            : periods[f.period]),
    ],
    ['categories', 'Categoria', f.categories.join(', ')],
    ['type', 'Tipo', types[f.type]],
    ['status', 'Status', statuses[f.status]],
    ['company', 'Razão social' + (f.companyMatch === 'exact' ? ' exata' : ''), f.company.trim()],
    ['description', 'Descrição', f.description.trim()],
    ['dailyNumber', 'Nº diário', f.dailyNumber.trim()],
    ['number', 'ID interno', f.number.trim()],
    ['ticket', 'Ticket' + (f.ticketMatch === 'partial' ? ' parcial' : ''), f.ticket.trim()],
    ['cnpj', 'CNPJ' + (f.cnpjMatch === 'partial' ? ' parcial' : ''), f.cnpj.trim()],
    ['required', 'Obrigatórias', f.required.join(', ')],
    ['excluded', 'Excluídas', f.excluded.join(', ')],
    ['mode', 'Modo', f.mode !== 'smart' && modes[f.mode]],
    ['sort', 'Ordem', f.sort !== 'relevance' && sorts[f.sort]],
    [
      'fields',
      'Campos',
      [...f.fields].sort().join() !== [...defaults.fields].sort().join() &&
        (f.fields.map((k) => fields[k]).join(', ') || 'Nenhum'),
    ],
  ].filter(([, , v]) => v);
}
export const restrictive = (f) => chips(f).some(([k]) => !['mode', 'sort', 'fields'].includes(k));
