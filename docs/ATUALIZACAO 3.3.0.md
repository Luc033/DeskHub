# PROJETO DESKHUB — VERSÃO 3.3.0

## Evolução visual, experiência do usuário e Deep Search de atendimentos

---

# 1. Contextualização do projeto

A versão 3.2.1 do DeskHub foi implementada, publicada no GitHub e instalada com sucesso no ambiente local Windows utilizando Docker.

Repositório oficial:
https://github.com/Luc033/DeskHub

Versão base: v3.2.1.

Commit de referência: `fd7d3d7096b1dfbe7d6fb2df7463225d4971e394`.

O banco de dados real encontra-se atualizado, com 20 migrations reconhecidas e nenhuma pendência.

A nova versão 3.3.0 deverá promover uma evolução significativa na experiência visual do sistema e introduzir uma funcionalidade avançada de pesquisa histórica de atendimentos denominada **DeskHub Deep Search**.

As cinco imagens anexadas representam as referências visuais aprovadas pelo responsável pelo projeto.

## 1.1. Escopo da atualização

- Redesign da página de configurações de KPI.
- Redesign do modal de confirmação de exclusão de atendimentos.
- Redesign do modal de recuperação de atendimentos.
- Implementação da interface e do mecanismo de busca histórica inteligente de atendimentos.
- Implementação do modal de filtros avançados da busca.
- Consolidação dos componentes visuais reutilizáveis necessários.
- Implementação das animações e microinterações.
- Testes, validação, documentação e publicação.

## 1.2. Interpretação das referências visuais

Identifique as cinco imagens anexadas pelo conteúdo:

1. Página de metas de KPI.
2. Modal Excluir atendimento.
3. Modal Recuperar atendimento.
4. Página de atendimentos com campo de busca expandido e resultados históricos.
5. Modal Filtros avançados.

As imagens representam o design pretendido e devem ser utilizadas como referências complementares obrigatórias.

Reproduza com alta fidelidade:

- Hierarquia visual.
- Organização dos elementos.
- Proporções.
- Iconografia.
- Espaçamentos.
- Superfícies.
- Posicionamento dos controles.
- Identidade visual.
- Estilo dos botões.
- Aparência dos estados de interface.

Não reproduza eventuais erros de geração das imagens, textos incorretos, informações fictícias como dados reais ou comportamentos conflitantes com esta especificação.

Em caso de divergência entre uma imagem e esta especificação funcional, prevalece a especificação funcional.

---

# 2. Diretrizes gerais de design e arquitetura

## 2.1. Stack tecnológica

Preservar a stack existente:

- React 19.
- JavaScript.
- Vite 8.
- Tailwind CSS 3.4.
- Lucide React.
- Node.js.
- Express.js.
- Prisma ORM 5.22.
- PostgreSQL 16.
- Docker e Docker Compose.

Não realizar atualizações de versões principais das dependências como parte deste projeto.

Não migrar o projeto para TypeScript, Next.js ou outro framework.

Não introduzir bibliotecas de componentes ou animações sem necessidade técnica devidamente demonstrada.

Utilizar prioritariamente React, Tailwind CSS, CSS transitions e CSS keyframes.

## 2.2. Design system

Consolidar os tokens visuais já utilizados pelo DeskHub, preservando sua identidade.

### Paleta

| Token proposto | Valor | Aplicação |
|---|---|---|
| brand-primary | #175676 | Cor principal |
| brand-primary-hover | #114058 | Hover primário |
| brand-accent | #1FA697 | Destaques e ações positivas |
| brand-accent-hover | #188075 | Hover de destaque |
| brand-purple | #6A2C70 | Atendimento em progresso |
| brand-warning | #F2C94C | Alertas |
| danger | #DC2626 | Exclusões |
| danger-hover | #B91C1C | Hover destrutivo |
| surface | #FFFFFF | Cards e modais claros |
| background | #F8FAFC | Fundo claro |
| border | #E2E8F0 | Bordas |
| text-primary | #0F172A | Texto principal |
| text-secondary | #64748B | Texto secundário |
| dark-surface | #1E293B | Superfícies escuras |
| dark-background | #020617 | Fundo escuro |

Utilizar variações de opacidade e tonalidades derivadas desses tokens quando necessário.

Centralizar os tokens de maneira compatível com a arquitetura existente, sem provocar alterações visuais involuntárias em outros módulos.

## 2.3. Diretrizes de estilização

- Tipografia Inter.
- Ícones Lucide React.
- Cards com arredondamento de aproximadamente 16 px.
- Modais com arredondamento de aproximadamente 24 px.
- Inputs e botões com arredondamento de aproximadamente 12 px.
- Sombras suaves e proporcionais à hierarquia.
- Bordas discretas.
- Espaçamento baseado em múltiplos de 4 px.
- Gradientes sutis quando presentes nas referências aprovadas.
- Superfícies com excelente legibilidade.
- Estados de foco claramente perceptíveis.
- Contraste adequado aos requisitos de acessibilidade.
- Suporte integral ao tema claro e escuro.
- Responsividade sem sobreposição ou corte dos elementos.

Não modificar o cabeçalho global, o rodapé, a marca ou a navegação além do necessário para as funcionalidades solicitadas.

## 2.4. Sistema de animações

| Interação | Duração aproximada | Comportamento |
|---|---:|---|
| Abertura de modal | 220 ms | Fade, scale e deslocamento vertical |
| Fechamento de modal | 160 ms | Fade e redução suave |
| Backdrop | 200 ms | Transição de opacidade |
| Expansão da busca | 280 ms | Expansão horizontal |
| Recolhimento da busca | 220 ms | Recolhimento horizontal |
| Hover de cards | 150 ms | Elevação e destaque sutil |
| Feedback dos botões | 150 ms | Transição visual |
| Entrada dos resultados | 200 ms | Fade e deslocamento discreto |
| Aplicação de filtros | 200 ms | Atualização suave |
| Feedback de sucesso | 250 ms | Transição com ícone de confirmação |

Priorizar animações de transform e opacity quando possível.

Não provocar deslocamentos excessivos de layout ou animações que prejudiquem a digitação e o uso contínuo.

A expansão horizontal da busca poderá utilizar transições de largura devidamente controladas.

Respeitar `prefers-reduced-motion`.

Verificar se as classes de animação utilizadas estão efetivamente implementadas no Tailwind ou no CSS. Não depender de classes inexistentes.

---

# 3. ETAPA 01 — Redesign da página de configurações de KPI

Referência visual: imagem da página Metas de KPI.

Arquivos principais:

- `frontend/src/KpiSettings.jsx`
- `frontend/src/Settings.jsx`
- `backend/src/controllers/KpiSettingController.js`
- `frontend/src/lib/useDailyKpi.js`

## 3.1. Objetivo

Transformar o formulário atual em uma interface moderna de configuração de indicadores, com melhor hierarquia visual, organização e feedback de interação.

Preservar integralmente as regras de negócio implementadas nas versões 3.2.0 e 3.2.1.

## 3.2. Estrutura visual

Manter o menu lateral existente de configurações.

A página principal deverá possuir:

### Cabeçalho

- Ícone de indicadores dentro de uma superfície azul-petróleo ou turquesa.
- Título: Metas de KPI.
- Subtítulo: Configure suas metas pessoais de atendimento e indicadores.

### Banner informativo

Apresentar um card informativo horizontal com ícone de informação.

Texto:

“Suas metas atuais também se aplicam aos períodos anteriores. Os resultados registrados permanecem iguais.”

Utilizar uma superfície azul clara, borda discreta e contraste adequado.

### Grade de indicadores

Criar quatro cards individuais distribuídos em duas colunas no desktop e uma coluna em telas menores.

Cada card deverá possuir:

- Ícone.
- Superfície colorida discreta atrás do ícone.
- Título.
- Descrição auxiliar.
- Campo editável.
- Valor numérico destacado.
- Estados de foco, hover e validação.
- Eventual marca-d'água decorativa extremamente sutil, conforme a referência.

## 3.3. Card de ligações

Título: Meta diária de ligações.

Descrição: Quantidade de ligações atendidas por dia.

Ícone: PhoneCall.

Campo:

- Número inteiro.
- Controles de incremento e decremento.
- Edição manual.
- Valor mínimo: 0.
- Valor máximo: 10000.

Associar ao campo existente `dailyCallTarget`.

## 3.4. Card de tickets

Título: Meta diária de tickets.

Descrição: Quantidade de tickets respondidos por dia.

Ícone: Ticket.

Campo:

- Número inteiro.
- Controles de incremento e decremento.
- Edição manual.
- Valor mínimo: 0.
- Valor máximo: 10000.

Associar ao campo existente `dailyTicketTarget`.

## 3.5. Card de taxa de atendimento

Título: Meta de atendimento.

Descrição: Percentual mínimo de ligações atendidas.

Ícone: Target.

Campo:

- Valor percentual.
- Sufixo visual %.
- Valor mínimo: 0.
- Valor máximo: 100.
- Aceitar até duas casas decimais.
- Suportar adequadamente o formato decimal utilizado no Brasil.

Associar ao campo existente `attendanceRateTarget`.

## 3.6. Card de limite de pausas

Título: Limite diário de pausas.

Descrição: Tempo máximo de pausas por dia.

Ícone: Coffee ou Clock.

Disponibilizar dois campos:

- Horas.
- Minutos.

Permitir edição independente dos valores.

Respeitar:

- Horas entre 0 e 24.
- Minutos entre 0 e 59.
- Limite total de 1440 minutos.
- Quando forem selecionadas 24 horas, o campo de minutos deverá permanecer em zero.

Converter os valores para minutos antes de enviar ao backend.

Associar ao campo existente `dailyPauseLimitMins`.

## 3.7. Barra inferior de ações

Criar uma seção visualmente separada dos cards.

À esquerda, apresentar o estado atual do formulário.

Estados possíveis:

| Estado | Feedback |
|---|---|
| Sem alterações | Todas as alterações salvas |
| Alterado | Alterações não salvas |
| Salvando | Salvando configurações... |
| Sucesso | Configurações salvas com sucesso |
| Erro | Não foi possível salvar |

Utilizar ícones e cores semanticamente adequados.

À direita:

- Botão secundário Restaurar padrões.
- Botão primário Salvar configurações.

O botão de salvar deverá ficar indisponível quando:

- Não existirem alterações.
- Houver valores inválidos.
- Existir uma gravação em andamento.

Não perder os valores digitados em caso de erro.

## 3.8. Restauração dos padrões

Substituir o `window.confirm()` atual por um modal personalizado.

Título: Restaurar metas padrão?

Apresentar os valores padrão retornados pelo backend.

Atualmente:

- Ligações: 25.
- Tickets: 3.
- Taxa de atendimento: 94%.
- Pausas: 150 minutos.

Esses valores deverão ser obtidos da API, evitando duplicação desnecessária no frontend.

Ações:

- Cancelar.
- Restaurar padrões.

Após confirmação, preservar o comportamento de persistência existente, com feedback de sucesso ou erro.

## 3.9. Estados adicionais

Implementar:

- Skeleton durante carregamento inicial.
- Estado de erro de comunicação.
- Botão Tentar novamente.
- Validação individual dos campos.
- Feedback de alterações não salvas.
- Proteção contra saída acidental da página quando existirem alterações não salvas.
- Feedback acessível por leitores de tela.

## 3.10. Critérios de aceitação

- Aparência compatível com a referência aprovada.
- Os quatro indicadores continuam editáveis.
- Os valores persistem após atualização da página.
- As metas permanecem individuais por usuário.
- Os indicadores históricos respeitam as metas conforme as regras existentes.
- Restaurar padrões funciona corretamente.
- Nenhuma alteração nos cálculos ou resultados históricos armazenados.
- Suporte aos temas claro e escuro.

---

# 4. ETAPA 02 — Redesign do modal de exclusão de atendimento

Referência visual: imagem Excluir atendimento?

Arquivos principais:

- `frontend/src/Attendances.jsx`
- `frontend/src/shared/components/ConfirmDialog.jsx`
- `backend/src/controllers/AttendanceController.js`

## 4.1. Objetivo

Eliminar
