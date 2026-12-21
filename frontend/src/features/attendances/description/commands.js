export const navigation = [
  ['Left Right', 'Trocar grupo'],
  ['Up Down', 'Navegar'],
  ['Enter', 'Selecionar'],
  ['Esc', 'Fechar'],
];
export const commands = {
  Descrição: [
    ['Alt + D / F2', 'Focar a descrição e iniciar a sequência'],
    ['Alt + D → Num 0–9', 'Usar o grupo numérico'],
    ['Alt + D → Shift + Num 0–9', 'Usar o grupo Shift'],
    ['Alt + D → Ctrl + Shift + Num 0–9', 'Usar o grupo Ctrl + Shift'],
  ],
  'Área de transferência': [
    ['Ctrl + Alt esquerdo + C', 'Copiar a tratativa com variáveis resolvidas'],
    ['Ctrl + Alt esquerdo + V', 'Copiar anotações com variáveis resolvidas'],
    ['Ctrl + Alt esquerdo + F', 'Copiar o CNPJ formatado'],
    ['Ctrl + Alt esquerdo + G', 'Copiar o ticket com hashtag'],
    ['Ctrl + Alt + B / Ctrl + Alt + D', 'Copiar descrição formatada com ticket.'],
  ],
  'Finalização e navegação': [
    ['Ctrl + Shift + Enter', 'Finalizar e copiar a tratativa'],
    ...navigation.slice(0, 2),
    ['Enter / Esc', 'Selecionar ou fechar o seletor'],
  ],
};

export const tips = {
  description: 'Alt + D → Num 0–9 · Solte Alt antes do número. Até 2 s. Alternativa: F2 → Num 0–9.',
  cnpj: commands['Área de transferência'][2].join(' · '),
  ticket: commands['Área de transferência'][3].join(' · '),
  finish: commands['Finalização e navegação'][0].join(' · '),
};
