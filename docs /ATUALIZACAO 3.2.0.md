# PROJETO DESKHUB — ATUALIZACAO 3.2.0

## 1. CONTEXTO E OBJETIVO

Atue como engenheiro de software sênior full-stack, responsável pela análise, implementação, refatoração, validação e integração incremental de melhorias no projeto DeskHub.

Repositório:

https://github.com/Luc033/DeskHub

Branch principal: `main`.

Versão atual da aplicação: `3.1.0`.

Commit utilizado na pré-análise: `bc8f51c612572773f8f2e124714912b13733832f`.

Versão pretendida após a conclusão integral das demandas: `3.2.0`, seguindo Semantic Versioning.

A aplicação utiliza React, Vite, JavaScript, Tailwind CSS, Lucide React, Recharts, Node.js, Express, Prisma ORM, PostgreSQL, Docker e um serviço independente em Python/FastAPI.

O objetivo desta atualização é corrigir bugs existentes, melhorar a confiabilidade dos fluxos operacionais e implementar novas funcionalidades nos módulos de KPI e Atendimentos.

Não reconstruir o sistema do zero. Preservar funcionalidades existentes, dados, identidade visual, modo escuro, arquitetura geral e compatibilidade com registros anteriores.

## 2. REGRAS GERAIS DE IMPLEMENTAÇÃO

Antes de implementar qualquer alteração:

1. Inspecionar o estado atual do repositório.
2. Verificar a branch ativa, alterações locais, commits recentes e diferenças em relação ao commit da pré-análise.
3. Não sobrescrever alterações preexistentes do usuário.
4. Identificar as dependências entre as funcionalidades.
5. Reproduzir os bugs sempre que possível antes de corrigi-los.
6. Examinar as instruções de testes existentes em `.agents/skills/testing-deskhub-ui/SKILL.md`.
7. Não utilizar credenciais reais, backups privados ou bancos de produção para testes.
8. Preservar o padrão visual e os componentes existentes sempre que tecnicamente adequado.
9. Evitar duplicação de lógica, código morto e refatorações não relacionadas ao escopo.
10. Não introduzir dependências desnecessárias.
11. Implementar validações tanto no frontend quanto no backend quando aplicável.
12. Garantir que os dados pessoais permaneçam isolados por usuário.

Os nomes de funções, arquivos e números de linhas apresentados neste documento correspondem à pré-análise. Confirmar sua localização na versão efetivamente utilizada.

Não considerar uma tarefa concluída apenas porque o código compila. Os fluxos devem ser reproduzidos, testados e validados.

## 3. FLUXO DE DESENVOLVIMENTO E GIT

Executar as melhorias individualmente, utilizando as seguintes branches, nesta ordem:

1. `fix/kpi-historical-data`
2. `feat/kpi-settings`
3. `fix/attendance-draft-recovery`
4. `fix/attendance-cnpj-input`
5. `feat/attendance-description-copy`
6. `feat/attendance-editor-history`
7. `feat/attendance-dual-editor-shortcuts`
8. `feat/attendance-live-formatting`
9. `release/3.2.0`

Para cada etapa:

- Partir da branch `main` atualizada.
- Criar uma branch exclusiva.
- Investigar e implementar apenas a demanda correspondente.
- Executar os testes unitários, de integração e de interface pertinentes.
- Revisar o diff completo.
- Criar commits seguindo Conventional Commits.
- Apresentar os resultados dos testes e as alterações implementadas.
- Integrar a branch à `main` somente após aprovação dos testes e respeitando as permissões e proteções do repositório.
- Verificar novamente o funcionamento após a integração.
- Excluir a branch somente após confirmar que suas alterações estão preservadas na branch principal.
- Iniciar a próxima etapa a partir da `main` atualizada.

Não utilizar `git reset --hard`, `git push --force` ou comandos destrutivos para resolver conflitos ou excluir alterações do usuário.

Preferir exclusão segura com `git branch -d`. Caso seja utilizado squash merge, verificar pelo PR e pelo conteúdo integrado que todas as alterações foram preservadas antes de excluir a branch.

Caso não exista autorização ou acesso para integrar alterações ao repositório remoto, entregar a branch, os commits e as instruções de integração, sem contornar as restrições.

Manter a versão da aplicação como `3.1.0` durante as etapas intermediárias. Atualizar a versão somente na etapa final de release.

---

# ETAPA 01 — CORREÇÃO DOS KPIs RETROATIVOS

Branch: `fix/kpi-historical-data`

## 01.1. Problema

O módulo de KPI não apresenta corretamente dados de períodos anteriores quando o usuário seleciona outros meses e anos, tanto na visão mensal quanto na visão semanal.

Exemplo relatado: dezembro de 2025 apresenta os indicadores realizados zerados, embora seja esperado que existam registros históricos.

## 01.2. Arquivos relevantes

- `frontend/src/Kpi.jsx`
- `frontend/src/Attendances.jsx`
- `backend/src/controllers/KpiController.js`
- `backend/src/controllers/AttendanceController.js`
- `backend/src/routers/routes.js`
- `backend/prisma/schema.prisma`
- Migrations relacionadas a `Attendance`, `DailyKpi` e `User`.

## 01.3. Investigação inicial obrigatória

Verificar se:

- Existem atendimentos registrados nos períodos retroativos.
- Os registros históricos possuem o `userId` correto.
- Existem registros antigos com `userId` nulo em decorrência de migrations anteriores.
- As APIs `/api/attendances` e `/api/kpis` retornam corretamente os registros históricos do usuário.
- Os campos `openedAt`, `date`, `type`, `status`, `missedCalls` e `pausesMins` são interpretados corretamente.
- Existem divergências de data ou fuso horário.
- O frontend está recebendo respostas HTTP de erro e tratando-as incorretamente como listas vazias.

Não presumir que todos os dados zerados são consequência exclusiva do agrupamento semanal.

Não vincular automaticamente registros órfãos a um usuário sem evidência de propriedade. Não inventar, recriar ou alterar dados históricos para simular a resolução do bug.

## 01.4. Defeitos identificados na pré-análise

O componente `Kpi.jsx` calcula a semana relativa ao mês por meio de:

```javascript
const weekNum = getISOWeek(currentDate) - firstWeek + 1;
```

Essa implementação falha na transição entre anos ISO.

Também existe:

```javascript
for (let w = 1; w <= 5; w++) {
```

Essa limitação pode excluir uma sexta semana parcial.

Outros pontos identificados:

- O cálculo de ligações perdidas utiliza índices do array para reconstruir o número da semana.
- As consultas HTTP são executadas no carregamento inicial, sem tratamento adequado de falhas.
- Os estados inicializados com arrays vazios fazem erros de carregamento parecerem ausência de dados.
- O dashboard mistura datas locais do navegador com datas registradas pelo backend.
- O radar operacional utiliza uma comparação baseada em dia e mês, sem considerar adequadamente o ano selecionado.
- O gráfico semanal possui eixo de percentual inicialmente limitado ao intervalo de 80% a 100%.
- O estado de feriados nacionais é inicializado vazio e não possui preenchimento identificado na versão analisada.

## 01.5. Implementação

Extrair a lógica de calendário, agrupamento e cálculo de KPIs para funções puras, independentes da renderização React.

Implementar agrupamento semanal baseado em datas reais e início da semana, utilizando segunda-feira como referência, sem subtrair números ISO.

Considerar todas as semanas que intersectam o mês selecionado, inclusive meses com seis semanas parciais.

Preservar os dias pertencentes ao mês selecionado e evitar duplicação de registros na passagem entre meses.

Utilizar `America/Sao_Paulo` como referência de data operacional, de maneira consistente entre backend e frontend.

Tratar `DailyKpi.date` como data civil, sem deslocamento de dia provocado por conversões UTC.

Corrigir o cálculo das taxas de atendimento:

```text
Taxa = ligações atendidas / (ligações atendidas + ligações perdidas) × 100
```

Nos períodos agregados, calcular a taxa a partir dos totais, e não pela média simples dos percentuais diários.

Manter pausas em minutos durante os cálculos e converter para horas somente na apresentação.

Preservar a regra de contabilização de atendimentos existente, salvo se for identificado um defeito reproduzível que exija sua alteração. Documentar explicitamente qualquer mudança de semântica relacionada a atendimentos iniciados ou finalizados.

Caso seja necessário introduzir filtros de período nas APIs, implementar parâmetros opcionais como `from` e `to`, preservar o comportamento anterior quando não forem fornecidos e garantir o isolamento por `userId`.

A consulta retroativa deve permitir selecionar todos os anos em que existam registros, evitando limitações artificiais que tornem históricos antigos inacessíveis.

Implementar estados distintos para:

- Carregamento.
- Período sem registros.
- Falha na consulta.
- Dados carregados com sucesso.

O radar operacional deve apresentar informações coerentes com o dia atual. Quando um período histórico estiver selecionado, ocultar o radar de hoje ou apresentar uma indicação histórica explícita, sem misturar datas.

Verificar o funcionamento da contabilização de dias úteis e feriados. Restaurar ou corrigir a fonte de feriados, caso esteja incompleta, sem impedir a exibição dos indicadores quando essa fonte estiver indisponível.

Revisar também a sincronização de `missedCalls` e `pausesMins` em `Attendances.jsx`: impedir que valores antigos do localStorage sejam gravados automaticamente como dados do dia atual ao montar o componente ou trocar de usuário.

Utilizar uma operação de upsert segura para o registro diário de KPI, evitando a condição de corrida existente entre `findFirst`, `update` e `create`.

## 01.6. Critérios de aceitação

- Consultar dezembro de 2025 com registros de teste conhecidos.
- Consultar janeiro de um ano posterior.
- Consultar diferentes meses de anos anteriores.
- Validar a transição entre semanas ISO de dezembro e janeiro.
- Validar um mês com seis semanas parciais.
- Validar fevereiro em ano bissexto.
- Validar dias próximos à meia-noite considerando o fuso operacional.
- Validar a visão mensal.
- Validar todas as semanas disponíveis na visão semanal.
- Conferir totais de ligações, tickets, pausas e percentual de atendimento.
- Confirmar que semanas e dias não são contabilizados em duplicidade.
- Confirmar que períodos sem registros são distinguidos de falhas HTTP.
- Confirmar que usuários diferentes não conseguem visualizar os dados históricos uns dos outros.
- Confirmar que nenhum dado existente foi alterado ou perdido.

---

# ETAPA 02 — CONFIGURAÇÃO PERSONALIZADA DE KPIs

Branch: `feat/kpi-settings`

## 02.1. Objetivo

Permitir que cada usuário configure suas próprias metas de produtividade pelo frontend, sem alteração manual do código-fonte.

## 02.2. Valores padrão existentes

| Parâmetro | Valor padrão |
|---|---:|
| Meta diária de ligações | 25 |
| Meta diária de tickets | 3 |
| Meta de percentual de atendimento | 94% |
| Limite diário de pausas | 150 minutos |

Preservar esses valores como padrão para todos os usuários que ainda não possuírem configurações personalizadas.

## 02.3. Interface

Modificar `frontend/src/Settings.jsx`.

Na navegação lateral de configurações, inserir a opção `KPI` imediatamente após `Atendimentos` e antes de `Sistema`.

Ordem final:

```text
Minha Conta
Atendimentos
KPI
Sistema
```

O novo módulo deve estar disponível tanto para administradores quanto para usuários comuns.

Preservar a restrição administrativa existente da seção Sistema.

Utilizar um ícone do Lucide React relacionado a gráficos, metas ou indicadores, compatível com a versão instalada.

Criar um componente específico para a seção de configuração de KPIs, evitando aumentar desnecessariamente o tamanho de `Settings.jsx`.

Exibir os seguintes campos:

- Meta diária de ligações.
- Meta diária de tickets.
- Meta percentual de atendimento.
- Limite diário de pausa, apresentado em horas e minutos.

Adicionar botão `Salvar configurações` e, preferencialmente, uma opção para restaurar os valores padrão, mediante confirmação.

Utilizar a identidade visual do DeskHub e manter compatibilidade com o modo claro e escuro.

## 02.4. Backend e banco de dados

Criar um modelo Prisma específico para as configurações pessoais de KPI, preferencialmente `UserKpiSetting`.

Estrutura sugerida:

```prisma
model UserKpiSetting {
  id                   String   @id @default(uuid())
  userId               String   @unique
  dailyCallTarget      Int      @default(25)
  dailyTicketTarget    Int      @default(3)
  attendanceRateTarget Decimal  @default(94) @db.Decimal(5, 2)
  dailyPauseLimitMins  Int      @default(150)
  updatedAt            DateTime @updatedAt

  user User @relation(fields: [userId], references: [id])
}
```

Adicionar o relacionamento correspondente ao modelo `User`.

Adaptar os nomes e tipos às convenções do projeto.

Criar uma migration não destrutiva e validar sua aplicação sobre um banco contendo dados anteriores.

Criar endpoints autenticados:

```http
GET /settings/kpi
PUT /settings/kpi
```

O frontend deverá acessá-los utilizando o prefixo `/api/`.

O identificador do usuário deve ser obtido exclusivamente da autenticação, nunca de um `userId` fornecido pelo cliente.

Utilizar upsert para criação e atualização das configurações.

Não armazenar essas configurações no singleton global `SystemSetting`.

Validar:

- Metas de ligações e tickets: números inteiros não negativos, com limites operacionais razoáveis.
- Percentual: valor numérico entre 0 e 100.
- Pausas: horas e minutos válidos, convertidos para minutos inteiros.
- Rejeitar valores inválidos, infinitos, negativos, campos ausentes indevidos ou formatos incompatíveis.

Centralizar os valores padrão, evitando múltiplas fontes de verdade.

## 02.5. Integração com o dashboard

Remover os valores fixos de metas espalhados no `Kpi.jsx`.

Substituir todas as ocorrências relevantes por configurações do usuário, incluindo:

- Banco de tickets.
- Saldo acumulado.
- Meta de ligações.
- Mensagens do radar operacional.
- Metas proporcionais por semana.
- Metas proporcionais por mês.
- Linhas de referência dos gráficos.
- Limites de pausa.
- Cores e condições de atingimento das metas.
- Labels, tooltips e textos informativos.
- Domínios dos eixos dos gráficos.

Exemplo:

```text
Meta semanal de ligações =
meta diária × quantidade de dias úteis da semana selecionada
```

```text
Limite mensal de pausa =
limite diário em minutos × quantidade de dias úteis do mês
```

Os limites dos gráficos devem se adaptar às metas configuradas e aos valores realizados. Não fixar um domínio que oculte uma meta percentual inferior a 80%, por exemplo.

Para esta versão, utilizar as metas atualmente configuradas pelo usuário como referência para os períodos consultados, inclusive retroativos, sem modificar os valores históricos realizados.

Documentar essa decisão. O versionamento temporal das metas poderá ser desenvolvido posteriormente, caso necessário.

## 02.6. Critérios de aceitação

- A opção KPI aparece na posição solicitada.
- O ícone corresponde ao módulo.
- Um usuário comum consegue configurar suas metas.
- Os valores padrão são exibidos corretamente.
- É possível salvar valores personalizados.
- As configurações permanecem após atualizar a página.
- As configurações permanecem após logout e novo login.
- As configurações são recuperadas em outro navegador ou dispositivo.
- Usuários distintos possuem metas independentes.
- O radar operacional utiliza as novas metas.
- Os gráficos mensais e semanais refletem as novas metas.
- O limite de pausa é exibido corretamente em horas e minutos.
- Entradas inválidas são rejeitadas.
- Nenhum registro histórico realizado é alterado.

---

# ETAPA 03 — RECUPERAÇÃO DE ATENDIMENTOS E REAUTENTICAÇÃO

Branch: `fix/attendance-draft-recovery`

## 03.1. Objetivo

Garantir a preservação e recuperação integral dos dados de um atendimento quando ocorrer expiração da sessão, falha de conexão, atualização da página ou interrupção do autosave.

## 03.2. Arquivos relevantes

- `frontend/src/Attendances.jsx`
- `frontend/src/lib/attendanceDraftStorage.js`
- `frontend/src/contexts/AuthContext.jsx`
- `frontend/src/lib/api.js`
- `frontend/src/main.jsx`
- `frontend/src/App.jsx`
- `backend/src/controllers/AttendanceController.js`
- Middleware e rotas de autenticação.

## 03.3. Problemas identificados

O armazenamento local utiliza chaves globais, não vinculadas ao usuário.

O rascunho é salvo principalmente dentro do debounce do autosave, de 1.500 ms.

A recuperação utiliza:

```javascript
window.confirm(...)
```

O rascunho é excluído imediatamente após a confirmação.

O efeito responsável pelo template padrão pode sobrescrever a tratativa recuperada quando `editingId` estiver vazio.

A classificação por IA pode sobrescrever a categoria restaurada.

O rascunho não possui um envelope completo e versionado que identifique proprietário, tipo do atendimento e revisão do conteúdo.

O método `clearDraft()` não remove explicitamente todos os metadados.

Existem riscos de concorrência entre POST, PUT, finalização, cancelamento de requisições e limpeza do rascunho.

## 03.4. Armazenamento local

Reestruturar o serviço de rascunhos.

Utilizar chave específica por usuário, por exemplo:

```text
deskhub:attendance-draft:v2:<userId>
```

O rascunho deverá armazenar, no mínimo:

```javascript
{
  schemaVersion: 2,
  userId,
  draftId,
  attendanceId,
  attendanceType,
  updatedAt,
  revision,
  form: {
    descricao,
    ticket,
    cnpj,
    companyName,
    tratativa,
    notes,
    category
  }
}
```

Preservar outros campos relevantes existentes no formulário.

Registrar a versão local mais recente imediatamente ou por um mecanismo de persistência que não dependa exclusivamente do debounce da API.

O autosave remoto pode permanecer com debounce, mas a persistência local deve proteger inclusive os últimos caracteres digitados.

Não limpar um rascunho cuja revisão seja posterior à revisão confirmada pelo backend.

Não permitir que um usuário recupere rascunhos pertencentes a outro usuário.

Rascunhos antigos sem identificação de proprietário não devem ser automaticamente atribuídos a qualquer conta autenticada. Implementar tratamento conservador e documentar a compatibilidade.

Não armazenar tokens de autenticação dentro do rascunho.

## 03.5. Modal reutilizável

Criar um componente React reutilizável de confirmação, por exemplo:

```text
shared/components/ConfirmDialog.jsx
```

Adaptar o caminho à estrutura existente.

Não utilizar `window.confirm()` para o fluxo de recuperação.

O componente deverá suportar:

- Título.
- Descrição.
- Conteúdo complementar opcional.
- Texto personalizado dos botões.
- Ações de confirmar e cancelar.
- Estado de processamento.
- Tratamento de erros.
- Acessibilidade de teclado.
- Gerenciamento e restauração de foco.
- Modo claro e escuro.
- Controle de sobreposição com outros modais.

Exemplo:

**Título:** Recuperar atendimento

**Descrição:** Encontramos um atendimento que não foi salvo integralmente antes do encerramento da sua sessão. Deseja recuperar os dados e continuar de onde parou?

**Botões:** Descartar rascunho e Recuperar atendimento.

Fechar o modal sem escolher explicitamente descartar não deverá apagar o rascunho.

## 03.6. Fluxo de recuperação

Após novo login do mesmo usuário, detectar a existência de rascunhos pendentes.

Garantir que o fluxo funcione mesmo quando a aplicação retornar inicialmente à aba Hub, pois `Attendances` é montado condicionalmente em `App.jsx`.

Ao confirmar a recuperação:

- Restaurar o tipo original: ligação ou ticket.
- Restaurar descrição.
- Restaurar ticket.
- Restaurar CNPJ.
- Restaurar razão social.
- Restaurar integralmente a tratativa final.
- Restaurar integralmente as anotações internas.
- Restaurar exatamente a categoria original.
- Restaurar o identificador do atendimento quando aplicável.
- Abrir o modal de atendimento.
- Continuar o autosave normalmente.

Se ainda não existir um atendimento correspondente no banco, criar um novo registro em progresso.

Se o registro já existir, pertencer ao usuário autenticado e estiver em progresso, retomá-lo em vez de criar uma duplicidade.

Se o registro existente estiver finalizado, indisponível ou apresentar divergência, tratar o conflito explicitamente. Não sobrescrever silenciosamente um atendimento finalizado.

Impedir que os efeitos de carregamento de templates, consulta de CNPJ e classificação automática por IA modifiquem os campos durante a recuperação inicial.

A categorização automática poderá voltar a funcionar quando o usuário efetivamente editar a descrição, respeitando as escolhas manuais de categoria.

Não remover o rascunho antes da confirmação de persistência integral da revisão restaurada.

## 03.7. Concorrência e autosave

Garantir que exista somente uma criação ativa para cada atendimento lógico.

Considerar uma chave de idempotência ou mecanismo equivalente caso o backend possa confirmar a criação depois que o frontend cancelou a requisição ou perdeu a resposta.

O cancelamento de uma requisição no navegador não garante que a operação não tenha sido executada no banco.

Implementar coordenação entre:

- Criação.
- Atualização.
- Autosave.
- Fechamento do modal.
- Recuperação.
- Finalização.

A finalização deverá persistir todos os campos atuais do atendimento, inclusive aqueles alterados imediatamente antes do clique, mesmo quando o debounce ainda não tiver executado.

Considerar uma atualização atômica no endpoint de finalização, com validação de propriedade e status.

Revisar o tratamento de respostas 401 para evitar múltiplos redirecionamentos, preservar o rascunho e manter o fluxo de autenticação consistente.

Não ampliar desnecessariamente o escopo para reconstruir todo o sistema de autenticação. Caso seja necessário implementar refresh token, fazê-lo com controles adequados e testes específicos, sem comprometer a recuperação.

## 03.8. Critérios de aceitação

- Expirar a sessão durante a digitação.
- Expirar a sessão antes do primeiro autosave.
- Expirar a sessão durante uma criação de atendimento.
- Expirar a sessão durante a atualização de um atendimento existente.
- Recuperar uma ligação.
- Recuperar um ticket.
- Recuperar todos os campos, inclusive categoria.
- Preservar espaços, quebras de linha, emojis e caracteres especiais.
- Recuperar uma tratativa diferente do template padrão.
- Confirmar que a IA não sobrescreve a categoria recuperada.
- Simular falha de rede durante a recuperação.
- Confirmar que o rascunho permanece disponível em caso de erro.
- Confirmar que aceitar a recuperação não cria atendimentos duplicados.
- Confirmar que descartar remove apenas o rascunho correspondente.
- Confirmar isolamento entre dois usuários no mesmo navegador.
- Alterar os campos e clicar imediatamente em Finalizar, validando a persistência integral.
- Validar o modal reutilizável no modo claro e escuro.

---

# ETAPA 04 — CORREÇÃO DO INPUT DE CNPJ

Branch: `fix/attendance-cnpj-input`

## 04.1. Problema

O input de CNPJ perde a posição do cursor durante a aplicação da máscara, dificultando a edição de caracteres intermediários.

Também não oferece comportamento confiável de Undo e Redo.

## 04.2. Causa identificada

O `onChange` aplica `maskCNPJ(e.target.value)` diretamente a cada alteração de um input controlado pelo React, sem preservar a seleção.

## 04.3. Implementação

Extrair a máscara, normalização e validação para funções testáveis ou um componente reutilizável de CNPJ.

Preservar a posição lógica do cursor em relação aos caracteres do identificador, independentemente dos separadores introduzidos pela máscara.

Utilizar `selectionStart`, `selectionEnd`, tipo de operação e restauração de seleção após a atualização do DOM, conforme a abordagem escolhida.

Tratar corretamente:

- Inserção intermediária.
- Backspace.
- Delete.
- Substituição de caracteres selecionados.
- Seleção parcial.
- Seleção total.
- Colagem.
- Edição junto aos separadores `.`, `/` e `-`.
- Undo e Redo.
- Composição de entrada e atalhos do navegador.

Preservar os caracteres posteriores ao ponto de edição.

Permitir estados intermediários de edição sem descartar silenciosamente caracteres válidos que apenas mudaram temporariamente de posição.

Manter validação final e máscara compatíveis com:

```text
00.000.000/0001-00
```

e com CNPJs alfanuméricos, nos quais as primeiras 12 posições podem conter letras e números e os dois dígitos verificadores permanecem numéricos.

Preservar a validação de dígitos verificadores já existente.

Implementar um histórico confiável caso a transformação programática do valor comprometa o histórico nativo do navegador.

A consulta à API de CNPJ deve continuar ocorrendo apenas quando houver um CNPJ completo e válido.

Cancelar ou desconsiderar respostas antigas quando o CNPJ tiver sido alterado, evitando associar uma razão social ao identificador incorreto.

## 04.4. Critérios de aceitação

- Digitar um CNPJ completo.
- Alterar o primeiro caractere.
- Alterar um caractere intermediário.
- Alterar o último caractere.
- Apagar caracteres próximos dos separadores.
- Substituir uma seleção parcial.
- Colar um CNPJ formatado.
- Colar um CNPJ não formatado.
- Validar CNPJ numérico.
- Validar CNPJ alfanumérico.
- Executar Ctrl+Z.
- Executar Ctrl+Y e Ctrl+Shift+Z quando aplicáveis.
- Confirmar que o cursor não salta indevidamente.
- Confirmar que nenhum caractere posterior é perdido indevidamente.
- Validar a consulta de razão social.

---

# ETAPA 05 — COPIAR DESCRIÇÃO COM NÚMERO DO TICKET

Branch: `feat/attendance-description-copy`

## 05.1. Problema

Atualmente, o botão de copiar descrição utiliza:

```javascript
copyToClipboard(`Auxílio referente ${form.descricao}`)
```

O número do ticket não é incluído.

## 05.2. Implementação

Criar uma função pura responsável por gerar a descrição completa.

Quando existir um identificador de ticket diferente de vazio ou somente `#`, concatená-lo ao texto.

Formato obrigatório:

```text
Auxílio referente {descrição} | referente ticket #{número}
```

Exemplo:

```text
Auxílio referente erro na emissão da NF-e | referente ticket #5837132
```

Quando não existir ticket real, preservar o comportamento anterior:

```text
Auxílio referente erro na emissão da NF-e
```

Considerar valores vazios, espaços em branco e normalização do prefixo para evitar duplicidade de hashtags.

Não modificar o valor original da descrição, nem incorporar essa concatenação à tratativa final.

Centralizar o acesso ao clipboard, utilizando uma abordagem compatível com o ambiente atual e tratamento adequado de falhas.

## 05.3. Critérios de aceitação

- Copiar descrição sem ticket.
- Copiar descrição com ticket.
- Copiar descrição contendo caracteres especiais.
- Copiar descrição com ticket contendo apenas `#`.
- Confirmar ausência de hashtags duplicadas.
- Confirmar a presença exata do separador ` | referente ticket `.
- Confirmar que os demais comportamentos de cópia não foram alterados.

---

# ETAPA 06 — HISTÓRICO INTELIGENTE DE EDIÇÃO

Branch: `feat/attendance-editor-history`

## 06.1. Objetivo

Melhorar os mecanismos de Undo, Redo e Limpar da tratativa final e implementá-los também nas anotações internas.

## 06.2. Defeitos identificados

Os handlers atuais adicionam uma entrada ao histórico a cada alteração do textarea, fazendo o Undo desfazer caractere por caractere.

O cursor é reposicionado no final do texto após Undo e Redo.

As anotações internas possuem estruturas parciais de histórico no código, mas não apresentam os respectivos controles visuais.

A limpeza da tratativa utiliza um template padrão que pode corresponder ao tipo incorreto de atendimento.

Algumas alterações programáticas, como inserção pelo autocomplete, não passam pelo mesmo mecanismo de histórico.

## 06.3. Implementação

Criar uma abstração reutilizável de gerenciamento de histórico de edição.

Manter históricos independentes para:

```text
tratativa
notes
```

Cada transação deverá preservar:

- Conteúdo anterior e posterior.
- Posição inicial e final da seleção.
- Tipo de operação.
- Informações necessárias para agrupamento.

Agrupar alterações consecutivas de digitação em palavras ou unidades naturais de edição.

Não depender apenas de um intervalo arbitrário de tempo para definir o agrupamento.

Uma palavra digitada integralmente deverá ser desfeita em uma única operação, e não em operações individuais para cada letra.

Tratar como transações específicas:

- Colagem.
- Substituição de seleção.
- Inserção de mensagem pronta.
- Inserção de emoji.
- Inserção de link.
- Inserção de rota.
- Exclusão de trecho.
- Limpeza do campo.
- Alteração de hiperlink, na etapa posterior.

Finalizar o agrupamento quando houver mudança relevante de cursor, campo, direção de edição ou tipo de operação.

Uma nova edição após Undo deverá invalidar corretamente o histórico de Redo.

Não compartilhar histórico entre atendimentos diferentes.

Integrar os atalhos Ctrl+Z, Ctrl+Y, Ctrl+Shift+Z e equivalentes com Meta quando aplicáveis, evitando a execução simultânea do histórico nativo e do histórico personalizado.

## 06.4. Interface

Adicionar às anotações internas os mesmos controles de:

- Desfazer.
- Refazer.
- Limpar.

Utilizar os ícones existentes no editor da tratativa final.

Os botões devem possuir tooltips, estados desabilitados quando não houver histórico disponível e identificação acessível.

Comportamento do botão Limpar:

- Tratativa final: restaurar o template padrão correspondente ao tipo do atendimento atual.
- Anotações internas: apagar integralmente o conteúdo, deixando o campo vazio.

A limpeza deve constituir uma transação que possa ser desfeita.

Preservar o botão de comunicação com a extensão externa existente na tratativa final.

## 06.5. Critérios de aceitação

- Digitar uma palavra e desfazê-la integralmente.
- Refazer a palavra.
- Digitar várias palavras e desfazê-las em grupos naturais.
- Desfazer uma colagem em uma única operação.
- Desfazer uma exclusão.
- Desfazer uma inserção de mensagem pronta.
- Limpar e restaurar o conteúdo por Undo.
- Validar o template de ligação.
- Validar o template de ticket.
- Confirmar que limpar anotações deixa o campo vazio.
- Confirmar que o histórico de um campo não altera o outro.
- Confirmar que o histórico não permanece ao trocar de atendimento.
- Confirmar que a posição do cursor e a seleção são restauradas corretamente.

---

# ETAPA 07 — DROPDOWNS E AUTOCOMPLETE NOS DOIS EDITORES

Branch: `feat/attendance-dual-editor-shortcuts`

## 07.1. Objetivo

Permitir a utilização de mensagens, emojis, rotas e links tanto na tratativa final quanto nas anotações internas.

## 07.2. Arquivos relevantes

- `frontend/src/Attendances.jsx`
- `frontend/src/useAutocomplete.js`
- `frontend/src/AutocompletePopover.jsx`
- Componentes e funções de histórico implementados na etapa anterior.

## 07.3. Problemas identificados

A função `handleInsertShortcut()` utiliza exclusivamente:

```javascript
form.tratativa
tratativaRef
cursorPos
```

O hook `useAutocomplete` também é instanciado exclusivamente para `tratativaRef`.

Consequentemente, conteúdos selecionados na toolbar são inseridos na tratativa final mesmo quando o usuário estava editando as anotações internas.

## 07.4. Arquitetura

Criar uma abstração de editor ativo capaz de identificar:

```javascript
activeEditor = "tratativa" | "notes";
```

Armazenar separadamente:

- Referência de cada editor.
- Seleção de cada editor.
- Posição do cursor.
- Estado de autocomplete.
- Histórico de edição.

Preferencialmente, definir uma interface comum de editor que permita obter o texto bruto, obter a seleção, substituir um intervalo, focar, executar Undo/Redo e obter coordenadas visuais do cursor.

Essa abstração será utilizada na etapa posterior para integrar um editor visual avançado sem reescrever toda a lógica dos atalhos.

Preservar a última seleção válida quando o usuário clicar na toolbar compartilhada ou no campo de busca do dropdown.

Não depender exclusivamente de `document.activeElement`, pois a abertura do dropdown pode transferir o foco para outro componente.

Quando nenhum editor tiver sido utilizado, utilizar a tratativa final como destino padrão.

## 07.5. Dropdowns superiores

Os botões Mensagens, Emojis, Rotas e Links deverão:

- Identificar corretamente o último editor ativo.
- Inserir o conteúdo na posição do cursor desse editor.
- Substituir o texto selecionado, quando houver.
- Restaurar o foco.
- Posicionar o cursor imediatamente após o conteúdo inserido.
- Registrar a operação no histórico correto.
- Preservar o comportamento atual de copiar o conteúdo inserido ao clipboard, quando aplicável.

## 07.6. Atalhos de autocomplete

Implementar os seguintes gatilhos nos dois editores:

| Gatilho | Funcionalidade |
|---|---|
| `/` | Mensagens |
| `\|` | Mensagens |
| `&` | Links |
| `:` | Emojis |
| `<` | Rotas |

O código atual utiliza `/` para mensagens. Adicionar `|` conforme a solicitação e preservar `/` por compatibilidade.

Centralizar a definição dos gatilhos e seus metadados, evitando divergências entre `useAutocomplete.js` e `AutocompletePopover.jsx`.

Preservar a busca por título, nome e comando cadastrado.

A seleção do item deverá substituir apenas o intervalo correspondente ao gatilho e ao texto pesquisado.

Manter navegação com setas, Enter, Tab, Escape e mouse.

Evitar conflitos com URLs, pontuação comum, operadores matemáticos e digitação literal.

Não abrir o autocomplete indevidamente dentro de URLs ou trechos que estejam sendo interpretados como links ou código.

Não permitir que um popover aberto em um editor insira conteúdo no outro.

Ao alternar entre os campos, fechar ou atualizar corretamente o popover anterior.

Revisar o posicionamento do popover durante scroll, redimensionamento, seleção e abertura próxima às bordas da viewport.

O mecanismo deve continuar funcionando com os dois campos após a introdução do editor visual na etapa seguinte.

## 07.7. Critérios de aceitação

Testar os quatro dropdowns superiores individualmente em ambos os editores.

Testar todos os gatilhos individualmente em ambos os editores.

Testar inserção:

- No início do texto.
- No meio do texto.
- No final do texto.
- Sobre uma seleção.
- Após uma quebra de linha.
- Em textos extensos com scroll.
- Após trocar o foco de um editor para outro.
- Após pesquisar dentro de um dropdown.
- Com mouse.
- Com teclado.

Confirmar que nenhum conteúdo é inserido no campo incorreto.

Validar Undo e Redo após cada modalidade de inserção.

---

# ETAPA 08 — EDITOR DE TRATATIVA FINAL COM FORMATAÇÃO EM TEMPO REAL

Branch: `feat/attendance-live-formatting`

## 08.1. Objetivo

Transformar exclusivamente o campo Tratativa Final em um editor capaz de apresentar, durante a digitação, uma representação visual fiel à formatação aplicada pelo sistema externo de atendimento.

O campo Anotações Internas deverá continuar sendo um editor de texto puro, sem interpretação visual de marcações.

## 08.2. Requisito arquitetural obrigatório

O conteúdo bruto deve continuar sendo a fonte de verdade.

Exemplo:

```markdown
Para configurar a **Natureza de Operação**, acesse
[Todas as configurações](https://exemplo.com).
```

Esse conteúdo deve permanecer intacto no estado da aplicação, no autosave, no banco de dados, no sistema de recuperação e no clipboard.

A representação visual não deve transformar permanentemente o conteúdo em HTML, JSON de rich text ou Markdown normalizado.

Não reserializar o documento por meio de um conversor que possa alterar espaços, marcadores, linhas ou formatações particulares do sistema externo.

## 08.3. Escolha tecnológica

Avaliar preferencialmente CodeMirror 6 com extensões personalizadas.

A solução deverá utilizar o documento bruto do editor, transações, seleção, histórico, decorações de texto e componentes visuais interativos.

Avaliar APIs como:

```text
EditorState
EditorView
StateField
ViewPlugin
Decoration.mark
Decoration.replace
Decoration.widget
```

Verificar a compatibilidade das dependências escolhidas com React, Vite e as versões instaladas.

A utilização de Tiptap/ProseMirror somente será aceitável caso seja demonstrada a preservação exata do conteúdo bruto, sem conversões destrutivas ou perda de sintaxe.

Não utilizar uma simples div HTML sobreposta ao textarea como solução definitiva se isso comprometer alinhamento, quebra de linhas, seleção, clipboard, acessibilidade ou posicionamento do cursor.

Não implementar um editor `contenteditable` artesanal sem avaliar adequadamente os problemas de seleção, histórico, composição de entrada e sincronização do documento.

## 08.4. Estrutura proposta

```text
features/attendances/editor/
├── AttendanceEditor.jsx
├── PlainTextEditor.jsx
├── FormattingEditor.jsx
├── EditorToolbar.jsx
├── LinkEditorPopover.jsx
├── formattingParser.js
├── formattingDecorations.js
├── editorCommands.js
└── tests/
```

Adaptar a estrutura aos padrões definidos durante as etapas anteriores.

Evitar concentrar toda a implementação dentro de `Attendances.jsx`.

## 08.5. Parser personalizado

Criar um parser independente e testável para interpretar a sintaxe específica do sistema externo.

### Negrito

```markdown
**texto**
```

Apresentar o conteúdo em negrito.

### Itálico

```markdown
*texto*
```

Apresentar o conteúdo em itálico.

Suportar também conteúdo em itálico que atravessa múltiplas linhas, conforme o exemplo fornecido.

### Código inline

```markdown
`texto`
```

Apresentar o conteúdo utilizando fonte monoespaçada e identidade visual de código.

### Formatações combinadas

Não aplicar simultaneamente negrito, itálico e código sobre o mesmo trecho.

Implementar precedência determinística entre os tipos de formatação.

Para sequências ambíguas ou incompatíveis, preservar integralmente os caracteres originais e evitar interpretações destrutivas.

Validar os casos ambíguos contra o comportamento externo sempre que houver acesso autorizado. Caso não seja possível validar, documentar a convenção escolhida.

### Lista ordenada

```markdown
1. Primeiro item
2. Segundo item
```

Apresentar o marcador numérico e aplicar negrito a todo o conteúdo do item.

O negrito deverá abranger o item inteiro, não apenas palavras marcadas internamente.

Preservar o texto original, inclusive seus marcadores inline.

Permitir apagar ou editar o marcador numérico, removendo ou modificando o comportamento de lista.

Não renumerar automaticamente o documento bruto sem uma ação explícita do usuário.

### Lista não ordenada

```markdown
* Primeiro item
- Segundo item
```

Apresentar o marcador visual de lista e permitir negrito, itálico e código em trechos específicos do item.

Preservar o caractere original utilizado pelo usuário, seja `*` ou `-`.

O usuário deve conseguir remover o marcador diretamente e retornar a um parágrafo normal.

### Hiperlinks

```markdown
[Título do link](https://exemplo.com)
```

Apresentar apenas o título, estilizado em azul e sublinhado.

O endereço deverá permanecer preservado no documento bruto.

Implementar tratamento adequado de URLs, incluindo parâmetros de consulta e caracteres válidos.

### Imagens

```markdown
![Descrição](images/cog.png)
```

Preservar integralmente a sintaxe.

Não buscar automaticamente caminhos relativos no ambiente externo, nem utilizar credenciais ou sessões de outros sistemas para obter imagens.

Implementar representação visual segura quando existir uma origem conhecida e autorizada.

Quando não for possível determinar a origem, utilizar uma indicação visual ou manter a sintaxe disponível, sem perder o conteúdo bruto.

A fidelidade visual de imagens externas constitui uma melhoria secundária em relação à estabilidade do editor.

### Outros caracteres

Preservar:

- Emojis.
- Acentos.
- Espaços duplicados.
- Quebras de linha.
- Aspas.
- Caracteres de escape.
- Símbolos matemáticos.
- Marcações incompletas.
- Texto colado de fontes externas.

Não executar HTML fornecido pelo usuário.

Não utilizar `dangerouslySetInnerHTML` com conteúdo não sanitizado.

## 08.6. Formatação contextual

Implementar um comportamento semelhante ao Live Preview de editores modernos.

Quando o cursor estiver fora de um trecho formatado:

- Exibir o conteúdo estilizado.
- Ocultar visualmente os delimitadores de formatação correspondentes.

Quando o cursor entrar em um trecho formatado:

- Revelar os delimitadores necessários à edição.
- Permitir inserir palavras dentro da formatação.
- Permitir apagar os marcadores.
- Permitir alterar a extensão do trecho formatado.

Quando o cursor sair:

- Reaplicar a representação visual correspondente.

A ocultação dos marcadores deverá ser exclusivamente visual.

Não alterar o conteúdo bruto para implementar esse comportamento.

Garantir estabilidade da seleção ao revelar ou ocultar marcadores, evitando saltos de cursor, alterações bruscas de layout, flicker e perda de foco.

Listas devem possuir marcadores diretamente editáveis ou mecanismos equivalentes de exclusão intuitiva.

## 08.7. Popover de hiperlink

Ao clicar em um hiperlink existente, abrir um popover contextual, semelhante ao comportamento do Google Docs.

Exibir:

- Campo de título.
- Campo de URL.
- Botão para testar o link em uma nova guia.
- Botão Salvar.
- Botão Cancelar.
- Opção Remover link.

Ao salvar, substituir apenas o intervalo bruto correspondente ao hiperlink.

Ao cancelar, preservar o conteúdo original.

Ao remover, manter preferencialmente o título como texto comum.

A alteração deverá constituir uma única transação de histórico, permitindo Undo e Redo.

O botão de teste deverá abrir somente protocolos autorizados, como HTTP e HTTPS.

Bloquear esquemas como `javascript:` e outros protocolos potencialmente perigosos.

Garantir a abertura em nova guia com proteção contra acesso à janela de origem.

Verificar efetivamente a abertura em nova guia no navegador, considerando os comportamentos preexistentes documentados pelo projeto.

Posicionar o popover corretamente junto ao link, inclusive em textos extensos com scroll.

Garantir compatibilidade com o modo claro e escuro.

## 08.8. Clipboard

Garantir que toda operação de cópia utilize o texto bruto.

Ctrl+C deverá copiar o intervalo bruto correspondente à seleção.

Ctrl+A, quando executado dentro do editor, deverá permitir selecionar integralmente seu documento.

Ctrl+A seguido de Ctrl+C deverá copiar o conteúdo bruto completo, inclusive:

- Asteriscos.
- Crases.
- Marcadores de lista.
- Sintaxe de hiperlinks.
- Sintaxe de imagens.
- Espaços.
- Quebras de linha.
- Emojis.

Não copiar apenas o conteúdo visual renderizado.

Não enviar HTML estilizado como substituto do texto bruto.

Ao clicar em Finalizar, persistir o atendimento e copiar exclusivamente o conteúdo bruto da tratativa final.

Não concatenar anotações internas, descrição, categoria ou outros campos ao clipboard da tratativa.

Preservar também o comportamento do botão Copiar e fechar dos atendimentos finalizados.

Caso o navegador bloqueie o clipboard, informar adequadamente o usuário, sem apresentar uma confirmação falsa de sucesso ou perder o conteúdo.

## 08.9. Integração com funcionalidades existentes

O novo editor deverá continuar compatível com:

- Autosave.
- Recuperação de rascunhos.
- Reautenticação.
- Undo e Redo agrupados.
- Limpar e restaurar template.
- Inserção por dropdowns.
- Inserção por autocomplete.
- Mensagens prontas.
- Emojis.
- Links.
- Rotas.
- Comunicação com a extensão externa.
- Categoria do atendimento.
- Criação e edição de atendimentos.
- Finalização.
- Cópia do texto bruto.

Utilizar uma fonte de verdade consistente para o histórico.

Caso seja utilizado o histórico nativo do CodeMirror, configurar o agrupamento para atender aos critérios de Undo por palavra e integrar os botões compartilhados sem manter dois históricos conflitantes.

A integração com o autocomplete deve obter as coordenadas do cursor utilizando a API do editor quando disponível, em vez de depender da antiga técnica de textarea espelhado.

Nas anotações internas, preservar a implementação de texto puro, incluindo histórico, dropdowns e atalhos, sem aplicar decorações de formatação.

## 08.10. Testes específicos

Testar isoladamente:

```markdown
**Negrito**

*Itálico*

`Código`

1. Item inteiramente em negrito

* Item com **negrito parcial**

- Item com *itálico parcial* e `código`

[Central de ajuda](https://ajuda.bling.com.br/)

![preferencias](images/cog.png)
```

Testar também o seguinte conteúdo de referência:

```markdown
Para configurar a natureza de operação no sistema, posicione o mouse sobre o **ícone da engrenagem** ![preferencias](images/cog.png) e clique em '**Todas as configurações > Notas fiscais > Natureza de Operação**'.

Se for o seu primeiro acesso e/ou você não tiver nenhuma natureza ativa, você poderá clicar em '**+ Cadastre uma Natureza de Operação**' e responder o formulário, para que o sistema crie as naturezas de operação adaptáveis à sua empresa.

*A criação de naturezas com as tributações preenchidas, é disponibilizada apenas para o Simples Nacional.
Elas são feitas a partir de regras tributárias padrões para este regime. Porém, recomendamos que solicite uma verificação para o seu contador, caso seu negócio possua exceções.
Caso tenha marcado as opções do Regime Normal (Lucro Presumido ou Lucro Real), serão criadas duas Naturezas de Operação de venda e compra, que devem ser preenchidas de acordo com o seu modelo de empresa, com ajuda do seu contador.*

Com as naturezas criadas, clique em uma delas para editar.

Passo 1 -  No campo '**Descrição**', coloque um nome para identificar o tipo de natureza

Passo 2 - **Série**: Defina o número de série que será utilizado conforme a orientação do seu contador

Passo 3 - **Tipo**: Escolha o tipo de operação que será realizada por essa natureza

Passo 4 - Selecione o** Código de regime tributário **cumprido pela sua empresa

Passo 5 - No **Indicador de presença**, indique a forma que operação será feita

Nas opções abaixo, clique para definir (verde para sim e cinza para não) se a operação é: Faturada, De ou para o Consumidor Final, Operação de devolução de mercadorias.

Por fim, dentro da natureza de operação, você encontrará os campos de **Regras de Tributação**, onde poderá configurar impostos como: ICMS, IPI, PIS, COFINS, ISSQN, Outros e Retenções.

[Temos um artigo completo com os detalhes de cada campo](https://ajuda.bling.com.br/hc/pt-br/articles/360034982693)
```

Validar o texto original fornecido pelo solicitante como fixture, inclusive espaços finais e quebras de linha, sem normalização desnecessária.

Confirmar que o conteúdo bruto copiado é exatamente igual ao documento original, exceto pelas alterações explicitamente realizadas pelo usuário.

Testar adicionalmente:

- Inserção de texto dentro de um trecho em negrito.
- Remoção de um delimitador.
- Inclusão e exclusão de itens de lista.
- Formatação incompleta durante a digitação.
- Marcadores adjacentes.
- Itálico multilinha.
- Cópia de uma seleção parcial.
- Cópia integral do documento.
- Colagem de texto bruto.
- Edição de hiperlink.
- Remoção de hiperlink.
- Abertura de hiperlink em nova guia.
- Bloqueio de URLs perigosas.
- Uso de autocomplete próximo a texto formatado.
- Undo e Redo.
- Recuperação após expiração da sessão.
- Finalização do atendimento.
- Textos extensos.
- Scroll.
- Seleção por teclado.
- Seleção por mouse.
- Composição de caracteres acentuados.
- Emojis.
- Navegadores Chromium e Firefox.
- Modo claro e escuro.

Confirmar que o mesmo texto inserido nas anotações internas permanece integralmente sem estilização.

## 08.11. Condição de conclusão

Não considerar a etapa concluída se existir apenas uma prévia separada do editor.

O objetivo é que a formatação visual esteja integrada ao próprio campo de edição da tratativa final.

Um modo opcional de visualização do texto bruto poderá ser incluído como mecanismo complementar, mas não substitui a experiência de formatação em tempo real.

Priorizar integridade do documento, estabilidade do cursor e preservação de funcionalidades existentes sobre detalhes cosméticos secundários.

---

# ETAPA 09 — TESTES INTEGRADOS, RELEASE E VERSIONAMENTO

Branch: `release/3.2.0`

## 09.1. Revisão geral

Após a integração das etapas anteriores, revisar integralmente as alterações realizadas.

Executar:

- Build do frontend.
- Lint do frontend.
- Testes unitários.
- Testes de integração da API.
- Testes de interface.
- Testes de persistência.
- Testes de migrations.
- Testes de regressão.
- Testes de isolamento por usuário.
- Testes integrados de autenticação e recuperação.

Como o repositório possui cobertura automatizada limitada, implementar testes necessários para proteger as funcionalidades introduzidas.

Não substituir testes por scripts que sempre retornem sucesso.

Utilizar banco de testes isolado.

Validar tanto a criação de um ambiente limpo quanto a atualização de um ambiente contendo registros anteriores.

## 09.2. Bloqueios preexistentes

A pré-análise identificou possíveis problemas anteriores à atualização:

- Divergência entre `AiController.js` e a importação `aiController` em sistemas Linux.
- Possíveis inconsistências entre migrations e o schema Prisma.
- Credenciais administrativas e uma possível chave de API presentes em arquivos versionados.
- Falhas de isolamento de dados em alguns controllers.

Não utilizar credenciais presentes no repositório para testes.

Caso problemas preexistentes impeçam o build ou a execução dos testes, registrar separadamente, realizar somente os ajustes autorizados e necessários ou informar o bloqueio.

Não ocultar esses problemas nem considerar o sistema integralmente seguro apenas porque as novas funcionalidades passaram nos testes.

Não utilizar `prisma migrate reset`, `db push --force-reset` ou procedimentos destrutivos em bancos existentes.

## 09.3. Versionamento

Atualizar a versão visível do DeskHub de:

```text
V3.1.0
```

para:

```text
V3.2.0
```

Na versão analisada, o valor encontra-se diretamente em `frontend/src/App.jsx`, dentro do footer.

O footer não é exibido na página de configurações.

Garantir que a versão seja acessível em todas as páginas autenticadas, inclusive Settings, utilizando o footer existente ou uma indicação discreta que não prejudique o layout.

Centralizar a versão da aplicação em uma única fonte de verdade, evitando strings divergentes espalhadas pelo código.

Atualizar também:

- Badge de versão no README.
- Título desatualizado do README, quando aplicável.
- Metadados e manifests que representem a versão do produto.
- Lockfiles correspondentes quando houver mudança de versão nos manifests.
- Documentação das novas funcionalidades.

Não alterar versões independentes de componentes ou serviços que não representem a versão geral do produto sem justificativa.

Criar ou atualizar o arquivo `CHANGELOG.md`.

Estrutura sugerida:

```markdown
# Changelog

## [3.2.0]

### Added

- Configuração personalizada de metas de KPI.
- Modal reutilizável de recuperação de atendimentos.
- Controles de edição nas anotações internas.
- Suporte de atalhos nos dois editores.
- Editor de tratativa com formatação visual.
- Edição contextual de hiperlinks.

### Fixed

- Consulta retroativa de KPIs.
- Agrupamento semanal na transição de anos.
- Recuperação incompleta de atendimentos.
- Máscara e posição do cursor no campo CNPJ.
- Histórico de edição caractere por caractere.
- Inserção de atalhos no editor incorreto.
- Persistência de campos antes da finalização.

### Changed

- Armazenamento local de rascunhos separado por usuário.
- Organização dos componentes de edição.
- Centralização das configurações de KPI.
- Aprimoramento do fluxo de autosave.
```

Ajustar o changelog às funcionalidades efetivamente implementadas.

Após validação e integração da release à main, criar a tag `v3.2.0`, respeitando permissões e o fluxo de publicação do projeto.

## 09.4. Relatório final obrigatório

Ao concluir cada etapa, apresentar:

1. Branch utilizada.
2. Problema investigado.
3. Causa raiz confirmada ou hipótese ainda não confirmada.
4. Solução implementada.
5. Arquivos criados.
6. Arquivos alterados.
7. Migrations adicionadas.
8. Dependências adicionadas.
9. Testes executados.
10. Resultados dos testes.
11. Riscos residuais.
12. Problemas preexistentes encontrados.
13. Commits realizados.
14. Status de integração à main.
15. Status de exclusão segura da branch.

Ao concluir a release, apresentar uma matriz consolidada de todas as demandas, classificadas como:

- Implementada e validada.
- Implementada parcialmente.
- Implementada sem validação completa.
- Bloqueada.
- Não implementada.

Não declarar sucesso em funcionalidades que não foram efetivamente testadas.

## 10. INÍCIO DA EXECUÇÃO

Iniciar exclusivamente pela Etapa 01, utilizando a branch `fix/kpi-historical-data`.

Realizar a investigação, reproduzir o problema, implementar a correção e executar seus testes.

Não iniciar a Etapa 02 enquanto a Etapa 01 não estiver validada e integrada conforme o fluxo de Git estabelecido.

Repetir o procedimento sequencialmente para as demais etapas, preservando todas as funcionalidades implementadas anteriormente.
