# DeskHub v3.3.0 — Especificação técnica e plano definitivo de implementação

**Documento integral — 19 seções.** Este arquivo substitui todas as versões parciais da especificação da v3.3.0, inclusive a que termina no início da etapa 02. Caso alguma etapa já tenha sido iniciada, preserve as alterações válidas e reconcilie-as com este documento antes de continuar. Não reinicie trabalhos concluídos sem necessidade.

# 1\. Contextualização e escopo

Repositório oficial: https://github.com/Luc033/DeskHub

Base: tag `v3.2.1`, commit `fd7d3d7096b1dfbe7d6fb2df7463225d4971e394`. A versão foi instalada com sucesso no ambiente local Windows + Docker Compose. O PostgreSQL real possui 20 migrations aplicadas, sem divergências, e dados que não podem ser perdidos. Verifique o estado atual da main e das branches antes de iniciar; não descarte commits posteriores ou trabalho em andamento.

A versão 3.3.0 deve entregar:

1. Redesign da página de configurações de KPI.
2. Redesign do modal de exclusão individual e coletiva de atendimentos.
3. Redesign do modal de recuperação de atendimentos.
4. Deep Search: pesquisa histórica inteligente por tratativa, descrição, CNPJ, razão social, ticket e, opcionalmente, anotações.
5. Modal de filtros avançados, filtros combináveis e apresentação dos resultados.
6. Componentes compartilhados, animações, acessibilidade, temas claro/escuro e responsividade.
7. Arquitetura, migrations não destrutivas, segurança, testes, documentação e publicação controlada da v3.3.0.

## 1.1. Referências visuais aprovadas

Identifique os cinco anexos pelo conteúdo, não pela ordem de upload:

|Imagem|Interface|
|-|-|
|01|Configurações de KPI — quatro cards e barra de ações|
|02|Modal Excluir atendimento? — ícone vermelho, card de identificação e alerta|
|03|Modal Recuperar atendimento — ícone de histórico, card do rascunho e três ações|
|04|Atendimentos — lupa expansível, campo de busca, filtros, resultados históricos|
|05|Modal Filtros avançados — campos estruturados, modos e ações|

As referências são obrigatórias para composição, identidade, hierarquia, iconografia e espaçamento. Não reproduza dados fictícios, erros de texto, status inexistentes, tamanho exagerado de elementos ou inconsistências funcionais das imagens. A especificação funcional prevalece: em particular, incluir os cinco campos pesquisados por padrão, o filtro dedicado de descrição e bloquear exclusão em massa durante busca histórica, mesmo se uma imagem mostrar comportamento diferente.

# 2\. Stack, identidade e design system

Preservar React 19, JavaScript, Vite 8, Tailwind CSS 3.4, Lucide React, Node.js, Express, Prisma 5.22, PostgreSQL 16 e Docker Compose. Não migrar frameworks, não atualizar versões principais, não adicionar bibliotecas de animação/componentes sem justificativa. Aproveitar componentes existentes e CSS/Tailwind. Preservar cabeçalho, rodapé, marca, navegação e aparência dos módulos fora do escopo.

## 2.1. Tokens visuais

|Token proposto|Hexadecimal|Aplicação|
|-|-|-|
|brand-primary|#175676|Ações primárias e identidade|
|brand-primary-hover|#114058|Hover primário|
|brand-accent|#1FA697|Turquesa, destaques e modo escuro|
|brand-accent-hover|#188075|Hover do destaque|
|brand-purple|#6A2C70|Atendimento em progresso|
|brand-warning|#F2C94C|Atenção|
|danger|#DC2626|Ações destrutivas|
|danger-hover|#B91C1C|Hover destrutivo|
|surface|#FFFFFF|Cards e modais claros|
|background|#F8FAFC|Fundo claro|
|border|#E2E8F0|Bordas|
|text-primary|#0F172A|Texto principal|
|text-secondary|#64748B|Texto secundário|
|dark-surface|#1E293B|Superfícies escuras|
|dark-background|#020617|Fundo escuro|

Esses valores derivam das cores já usadas no projeto; os nomes dos tokens são propostos. Centralizar somente o necessário em CSS/Tailwind, com variações semânticas e contraste suficiente. Inter, Lucide, cards de aproximadamente 16 px de raio, modais de 24 px, inputs/botões de 12 px, espaçamentos em múltiplos de 4 px, bordas e sombras discretas, gradientes suaves quando úteis. Estética SaaS premium sem elementos ornamentais excessivos. Suportar tema claro e escuro e resoluções menores.

## 2.2. Animações

|Interação|Duração aproximada|Efeito|
|-|-:|-|
|Abertura de modal|220 ms|Fade, scale discreto, deslocamento vertical|
|Fechamento de modal|160 ms|Transição inversa|
|Backdrop|200 ms|Opacidade, desfoque moderado|
|Expansão da busca|280 ms|Largura, foco no input|
|Recolhimento|220 ms|Transição de largura|
|Hover de cards/botões|150 ms|Elevação discreta e cor|
|Entrada de resultados|200 ms|Fade e deslocamento leve|
|Aplicação de filtros|200 ms|Transição suave|
|Feedback de sucesso|250 ms|Ícone e estado visual|

Priorizar `transform` e `opacity`. Implementar as classes efetivamente; não pressupor plugin Tailwind de animações. Respeitar `prefers-reduced-motion`. Não animar repetidamente ícones, não prejudicar digitação, foco, desempenho ou leitura. Manter o modal acessível durante a animação de fechamento.

# 3\. Etapa 01 — Página de configuração de KPI (imagem 01)

Arquivos de referência: `frontend/src/KpiSettings.jsx`, `frontend/src/Settings.jsx`, `backend/src/controllers/KpiSettingController.js`, `frontend/src/lib/useDailyKpi.js`, `frontend/src/lib/kpi.js`.

## 3.1. Layout

Manter menu lateral existente. Cabeçalho com ícone de indicadores, título **Metas de KPI** e subtítulo “Configure suas metas pessoais de atendimento e indicadores.” Banner informativo com ícone Info e texto “Suas metas atuais também se aplicam aos períodos anteriores. Os resultados registrados permanecem iguais.” Grade 2x2 de cards no desktop e uma coluna em telas menores. Cada card possui ícone Lucide sobre superfície suave, título, descrição auxiliar, campo editável, valor destacado e feedback de foco/validação. Evitar cards redundantes dentro de um segundo contêiner excessivamente espaçado.

|Card|Campo persistido|Ícone|Validação|
|-|-|-|-|
|Meta diária de ligações|dailyCallTarget|PhoneCall|Inteiro 0–10000|
|Meta diária de tickets|dailyTicketTarget|Ticket|Inteiro 0–10000|
|Meta de atendimento|attendanceRateTarget|Target|0–100%, até duas casas decimais|
|Limite diário de pausas|dailyPauseLimitMins|Coffee ou Clock|Horas 0–24, minutos 0–59, total até 1440|

Ligações: “Quantidade de ligações atendidas por dia.” Tickets: “Quantidade de tickets respondidos por dia.” Taxa: “Percentual mínimo de ligações atendidas.” Pausas: “Tempo máximo de pausas por dia.” Campos numéricos com edição manual e incremento/decremento acessíveis. Aceitar vírgula decimal em português brasileiro sem arredondar valores silenciosamente; rejeitar entradas inválidas. Ao informar 24 horas, minutos devem ser zero. Converter pausas para minutos antes de enviar à API.

## 3.2. Estados e ações

Barra inferior: estado à esquerda, ações Restaurar padrões e Salvar configurações à direita. Estados: todas as alterações salvas, alterações não salvas, salvando, sucesso e erro. Detectar mudanças comparando o formulário com a última resposta confirmada da API. Desabilitar salvar sem mudanças, com entradas inválidas ou gravação em curso. Bloquear cliques duplicados; preservar texto digitado após falha. Skeleton inicial, erro com Tentar novamente, feedback inline e acessível. Não perder dados ao atualizar o estado de carregamento. Avisar antes de sair da tela com alterações pendentes, inclusive ao mudar de seção dentro do aplicativo quando aplicável.

## 3.3. Restaurar padrões

Substituir `window.confirm()` por modal visual, título **Restaurar metas padrão?**, mostrando os valores retornados pela API (atualmente 25 ligações, 3 tickets, 94%, 150 minutos). Não duplicar constantes do servidor. Cancelar preserva o formulário; confirmar aplica e persiste os padrões conforme comportamento existente, exibindo loading, sucesso ou erro. Se falhar, não substituir o estado salvo localmente por dados não confirmados.

## 3.4. Aceitação

Os quatro campos persistem por usuário após reload; regras retroativas, dados históricos, KPIs, autenticação e API permanecem compatíveis. Validar limites, casas decimais, conversão de pausas, restauração, erro, cancelamento, estado dirty, temas e acessibilidade. Não criar migration para uma mudança puramente visual.

# 4\. Etapa 02 — Modal de exclusão de atendimento (imagem 02)

Arquivos: `frontend/src/Attendances.jsx`, `frontend/src/shared/components/ConfirmDialog.jsx`, `backend/src/controllers/AttendanceController.js`, rotas pertinentes.

## 4.1. Exclusão individual

Eliminar a confirmação nativa `window.confirm()` deste fluxo. Modal centralizado, largura desktop aproximada de 480–560 px, backdrop escurecido e desfoque moderado. Cabeçalho com Trash2 em superfície vermelha suave, botão X, título **Excluir atendimento?** e descrição objetiva de exclusão permanente.

Card de identificação com número, tipo (ligação/ticket), data/hora original, descrição e, quando existentes e pertinentes, razão social e número do ticket. Usar informações reais do registro selecionado e omitir campos ausentes. Não confundir número visual diário com o número interno do banco. A operação usa sempre o UUID real.

Alerta: “Esta ação não pode ser desfeita. O atendimento será removido junto com sua tratativa final.” Rodapé: **Cancelar** (neutro) e **Excluir atendimento** (vermelho). Ação segura recebe foco inicial. X e Escape cancelam antes de enviar a requisição. Backdrop não confirma ações destrutivas.

## 4.2. Comportamento e integridade

Não enviar DELETE antes de confirmação explícita. Durante a requisição, bloquear cliques duplicados e fechamento que deixe o resultado ambíguo. Aguardar resposta e verificar `response.ok`; não informar sucesso por HTTP 4xx/5xx. Em caso de falha, manter modal, dados e possibilidade de nova tentativa. Quando houver perda de resposta, reconciliar o estado com o servidor antes de afirmar sucesso ou repetir. Após confirmação, atualizar lista, resultados de pesquisa e indicadores afetados conforme as regras vigentes; não alterar KPIs por simples filtragem. Garantir autorização por `req.userId`; registros alheios não podem ser excluídos. Tratar interação com rascunho ativo sem descartar conteúdo silenciosamente.

## 4.3. Exclusão em massa

Substituir também o `window.confirm()` de **Excluir todos**. Modal informa quantidade, data selecionada, tipo e caráter permanente. Exigir confirmação adicional, por exemplo digitando EXCLUIR. Preservar o escopo da aba e data previamente selecionadas. Nunca interpretar filtros históricos como autorização de exclusão em massa.

Preferir endpoint transacional, autenticado, validando os UUIDs, o usuário, o tipo e o intervalo de abertura no fuso operacional; a operação não deve incluir registros criados após a confirmação sem nova revisão. Se o escopo tiver mudado, interromper e solicitar nova confirmação. Caso adote estratégia alternativa, documentar como evita exclusões parciais silenciosas. Não enviar uma série de DELETEs e reportar sucesso global se algum falhar.

Durante Deep Search ativa, ocultar ou desabilitar Excluir todos. Preferência: desabilitar e explicar “Encerre a pesquisa para excluir os atendimentos da data selecionada.” A exclusão individual de um resultado permanece possível, com a mesma confirmação explícita.

## 4.4. Aceitação

Cancelar/X/Escape não alteram dados; exclusão individual usa UUID; exclusão coletiva permanece no escopo confirmado; cliques duplicados são bloqueados; falhas são visíveis; registros alheios são protegidos; indicadores e resultados se atualizam; nenhuma confirmação nativa nos fluxos contemplados. Testar temas e navegação por teclado.

# 5\. Etapa 03 — Modal de recuperação de atendimentos (imagem 03)

Arquivos: `frontend/src/App.jsx`, `frontend/src/shared/components/ConfirmDialog.jsx`, `frontend/src/lib/attendanceDraftStorage.js`, `frontend/src/lib/attendanceSession.js`, `frontend/src/Attendances.jsx`.

## 5.1. Layout

Modal centralizado com iconografia History/RotateCcw em turquesa, animação discreta executada uma única vez, botão X e título **Recuperar atendimento**. Descrição: “Encontramos um rascunho que não foi salvo integralmente. Deseja continuar de onde parou?”

Card com tipo, data da última alteração, descrição, razão social e ticket quando disponíveis. Identificar como Rascunho recuperável. Usar `attendanceType`, `updatedAt`, `form.descricao`, `form.companyName`, `form.ticket` e demais dados reais do objeto. Se útil, mostrar prévia curta de texto sem alterar o conteúdo. Não inventar números ou horários. Lidar com campos ausentes.

## 5.2. Ações e semântica

* **Recuperar atendimento** (primária): navegar para Atendimentos e reabrir o registro correspondente preservando `draftId`, `attendanceId`, tipo, descrição, CNPJ, razão social, ticket, categoria, tratativa e anotações. Restaurar todos os campos, preservar texto bruto e fluxo de autosave. Não criar novo registro por engano, não eliminar o rascunho antes de confirmação de persistência, não sobrescrever alterações concorrentes.
* **Recuperar depois** (secundária): fechar sem perder o rascunho e disponibilizar indicador discreto, acessível e acionável para reabrir o modal.
* **Descartar rascunho** (destrutiva secundária): abrir confirmação adicional explicando que as alterações locais não recuperadas serão descartadas; não excluir o atendimento existente no PostgreSQL. Cancelar essa confirmação retorna ao fluxo anterior. Usar a verificação de revisão vigente (`clearDraft`), bloquear descarte se outra aba tiver alterado o rascunho.
* **X ou Escape**: equivalentes a Recuperar depois, nunca a descarte.

Evitar exibir simultaneamente dois modais concorrentes sem controle de foco. Se houver conflito, apresentar mensagem clara e preservar o rascunho. Preservar separação por usuário, `schemaVersion`, revisão, UUID e dados `base` empregados na concorrência, autenticação e tratamento HTTP 409. Não recuperar automaticamente chaves legadas sem dono. Não modificar a lógica de 3.2.1 apenas para embelezar a tela.

## 5.3. Aceitação

Recuperar ligação e ticket após reload e reautenticação; recuperar depois; reabrir pelo indicador; cancelar descarte; descartar somente revisão correta; preservar registros já persistidos; detectar mudanças em outra aba; não criar duplicatas; respeitar sessão e usuário; preservar integralmente texto bruto e editores; suportar tema claro/escuro e teclado.

# 6\. Etapa 04 — Interface da Deep Search (imagem 04)

## 6.1. Objetivo e base existente

A busca histórica é uma base de conhecimento pessoal pesquisável. `GET /api/attendances` atualmente retorna os atendimentos do usuário, e o frontend filtra por data e tipo. A nova pesquisa deve consultar o backend diretamente, sem depender dos registros carregados no navegador. Preservar a listagem diária e os consumidores atuais da API, especialmente os KPIs históricos.

Modelo `Attendance` em `backend/prisma/schema.prisma` (campos relevantes): `id` (UUID), `number` (Int, autoincremento), `type`, `status`, `ticket`, `cnpj`, `companyName`, `tratativa` (Text), `notes` (Text), `descricao`, `category`, `openedAt`, `closedAt`, `userId`. Todos já existem. A div que mostra “Razão Social Indisponível” usa `form.companyName`; não pesquisar o HTML ou placeholders. Não consultar a BrasilAPI para preencher dados durante pesquisas históricas.

## 6.2. Campos e escopo padrão

|Informação|Campo|Comportamento padrão|
|-|-|-|
|Tratativa Final|tratativa|Pesquisar texto|
|Descrição|descricao|Pesquisar texto|
|Razão social|companyName|Pesquisar nome|
|CNPJ|cnpj|Pesquisar identificador normalizado|
|Número do ticket|ticket|Pesquisar identificador textual|
|Anotações|notes|Opcional, desmarcado por padrão|
|Número interno|number|Operador ou filtro específico|

Por padrão, pesquisar simultaneamente os cinco primeiros campos em todo o histórico autorizado, todos os tipos, status e categorias. A data da tela diária e a aba Ligações/Tickets não limitam automaticamente a busca. Filtros específicos podem restringir campos e período. Não impor limite temporal nem limitar resultados aos N registros mais recentes.

## 6.3. Lupa e input expansível

Posicionar imediatamente à esquerda do seletor de data, na região assinalada na imagem original do usuário. Manter abas Ligações/Tickets, data, Excluir todos e Novo. Estado recolhido: botão quadrado arredondado com `Search`, tooltip Pesquisar atendimentos. Ao clicar, expandir para a esquerda, aproveitar espaço disponível (aprox. 320–480 px em desktop), focar automaticamente, placeholder **Pesquisar atendimentos...**. Componentes internos: lupa, input, limpar (X), indicador de loading, botão `SlidersHorizontal` com contador de filtros. Em telas pequenas, reorganizar em linhas sem corte e sem sobreposição. Ícone e botões devem ter nomes acessíveis.

Debounce de 350 ms; Enter pesquisa imediatamente; aplicar filtros dispara uma consulta. Não duplicar requisições do Enter e debounce. Usar AbortController e identificador sequencial para ignorar respostas atrasadas. Com busca vazia e sem filtros restritivos, retornar à listagem normal. Com filtros válidos sem texto, permitir consultar todo o histórico filtrado. Preservar consulta, filtros, cursor e rolagem enquanto abre um resultado. Ao encerrar, restaurar aba/data anteriores. Durante pesquisa, separar claramente o estado diário do histórico; desabilitar exclusão coletiva; o seletor de data diário não pode alterar implicitamente o período da busca. Se oferecer controle de período ali, ele deve editar o filtro explicitamente e ser rotulado como tal. Indicadores do topo continuam independentes da pesquisa.

# 7\. Modelagem do mecanismo de busca inteligente

## 7.1. Estratégia

Busca híbrida lexical local: correspondências exatas/parciais, normalização, full-text search, similaridade por trigramas, reconhecimento de identificadores, relevância e sinônimos técnicos controlados. Não enviar dados a IA, embeddings remotos ou terceiros. Não apresentar busca lexical como compreensão semântica por IA. Tratar textos longos por termos, segmentos e mecanismos como `word\_similarity`, e não apenas similaridade global entre documento inteiro e consulta curta.

Normalização textual: equivalências Unicode, caixa, acentos e espaços; preservar texto original. Considerar configuração de pesquisa em português e tratamento separado de siglas, termos técnicos e identificadores. Normalização e stemming não devem corromper códigos, números ou palavras dentro do texto armazenado.

## 7.2. Regras por campo

### Tratativa e descrição

Localizar palavras, frases e trechos extensos. Descrição curta com alta correspondência recebe peso elevado. Exemplos: `rejeição 225`, `certificado digital`, `ICMS diferido`, `emissão de nota complementar`. Uma ocorrência apenas em `descricao` ou apenas em `tratativa` deve ser encontrada. Não exigir que ambas contenham o texto.

### Razão social

Buscar `companyName` completa ou parcialmente, por palavras, ignorando caixa e acentos. No modo inteligente, tolerar erros pequenos de digitação. Termos societários como LTDA, S/A e ME não devem impedir resultados relevantes quando omitidos; a correspondência exata deve preservar a distinção do nome completo normalizado. Não agrupar pessoas jurídicas de CNPJs diferentes. Não pesquisar “Razão Social Indisponível” ou “-” como se fossem nomes. Não obter novos dados da BrasilAPI.

### CNPJ

Compatibilidade numérica e alfanumérica. Normalizar conforme `frontend/src/lib/cnpj.js`: remover pontuação e espaços, preservar letras, caixa alta, zeros à esquerda; nunca converter em número. CNPJ completo: correspondência exata normalizada no filtro exato. Parcial: substring ou raiz explicitamente selecionada; não realizar fuzzy em documentos. Buscar documentos com máscara/sem máscara e históricos incompletos ou inválidos; não exigir dígito verificador válido na busca, sem alterar a validação do cadastro. Ex.: `12.345.678/0001-90` e `12345678000190` equivalentes; `12345678` pode localizar raiz e demais segmentos quando em modo parcial. Identificar visualmente pesquisa parcial. Testar CNPJ alfanumérico e zeros iniciais.

### Ticket

Tratar `ticket` como string; números, zeros à esquerda e identificadores textuais. Aceitar `#123456` e `123456` como equivalentes quando direcionados ao ticket (normalizar prefixo de apresentação, sem alterar identificadores internos). Correspondência exata ou parcial; exata por padrão no filtro dedicado. `#` isolado, placeholder inicial, não é identificador válido. Não usar fuzzy ou conversão numérica.

### Número do atendimento

Separar `number` do número do ticket. Pesquisa exata por operador `atendimento:` ou filtro dedicado; usar UUID para operações sobre o registro. Não pesquisar número diário calculado como se fosse número global.

## 7.3. Reconhecimento automático

CNPJ completo mascarado ou sem máscara recebe alta prioridade no campo CNPJ. Entrada `#123456` prioriza ticket. Sequências numéricas curtas podem corresponder a documentos, tickets e ocorrências textuais; não excluir silenciosamente resultados legítimos. Nome de empresa pesquisa `companyName` e demais campos ativos. Texto comum pesquisa campos textuais; identificadores recebem tratamento apropriado quando compatíveis. Reconhecimento automático altera ranking, não substitui filtros explícitos; respeitar campos selecionados. Um identificador completo pode aparecer em texto, mas não confundir documento quase igual por fuzzy. Para consulta exclusiva, usar filtros ou operadores direcionados.

## 7.4. Modos

* **Inteligente** (padrão): correspondência exata, parcial, full-text, similaridade e sinônimos locais; priorizar todas as palavras, admitir aproximações controladas.
* **Frase exata**: sequência normalizada dentro de um mesmo campo selecionado, sem expansão por sinônimos ou fuzzy.
* **Todas as palavras**: todos os termos presentes nos campos selecionados, podendo distribuir entre campos, exceto frases e cláusulas direcionadas.
* **Qualquer palavra**: pelo menos um termo presente, sempre respeitando restrições estruturadas e palavras obrigatórias/excluídas.

Os quatro modos afetam a consulta principal. Filtros específicos têm seus próprios modos de correspondência. Campos textuais com `NULL` são tratados como ausentes. Identificadores não recebem stemming ou correções aproximadas.

## 7.5. Fuzzy e precisão de códigos

Usar `pg\_trgm`, pesquisa por palavra/segmentos e limiares medidos. `certifcado digital` deve localizar certificado digital. `rejeição 225` não pode retornar apenas `rejeição 2250` como correspondência do código 225. Números e códigos exigidos devem corresponder a tokens inteiros; em pesquisas explícitas de identificadores parciais, a substring é intencional. Fuzzy não altera CNPJ, ticket, número interno nem identificadores técnicos precisos (ex.: códigos de rejeição, `cClassTrib`). Não reduzir todos os tokens ao mesmo radical ou tratar números próximos como sinônimos. Identificar resultados aproximados.

## 7.6. Sinônimos técnicos

Dicionário local versionado e testável: DIFAL ↔ diferencial de alíquota; NF-e ↔ NFe; NFC-e ↔ NFCe; NFS-e ↔ NFSe; ICMS-ST ↔ ICMS ST. Não presumir equivalência entre conceitos fiscais distintos. Expandir somente no modo inteligente, sem modificar textos, sem interferir nas frases exatas ou exclusões estritas.

## 7.7. Operadores e parser

|Sintaxe|Exemplo|
|-|-|
|Aspas (frase)|`"certificado digital"`|
|Exclusão|`IBS CBS -devolução`|
|Alternativas|`DIFAL OR "diferencial de alíquota"`|
|CNPJ|`cnpj:12345678000190`|
|Razão social|`empresa:"Comercial Alfa"`|
|Ticket|`ticket:123456`|
|Descrição|`descricao:"ICMS diferido"`|
|Tratativa|`tratativa:"rejeição 225"`|
|Anotações|`anotacoes:certificado`|
|Número interno|`atendimento:248`|

Implementar parser seguro com aspas, termos, grupos OR simples, campos e negação; não prometer álgebra booleana aninhada. AND implícito no modo Todas as palavras; OR implícito em Qualquer palavra; no Inteligente, ranking favorece todos os termos, sem relaxar condições obrigatórias, frases explícitas, campos direcionados ou números que precisam ser precisos. Documentar precedência dos OR simples e fornecer exemplos testados. Filtros do modal são AND com a consulta; negações são condições estritas, mesmo quando há OR. Operador explícito habilita busca no campo indicado para a cláusula, mesmo se estiver desmarcado na busca geral (documentar exceção). `cnpj:` completo e `ticket:` direcionado priorizam igualdade; permitir pesquisas parciais explícitas pelos filtros. Validar aspas, operadores desconhecidos, ausência de valores, tamanho e quantidade de termos. Consulta malformada retorna erro legível, não erro interno. Não interpolar a entrada como SQL ou como sintaxe tsquery sem interpretação e parametrização.

## 7.8. Ranking

Classificação determinística, priorizando: (1) identificadores completos exatos; (2) razão social exata; (3) frase exata na descrição; (4) frase exata na tratativa; (5) todos os termos; (6) correspondência parcial; (7) fuzzy; (8) sinônimos. Pesos calibrados em dados sintéticos; não deixar recência superar exatidão. Desempatar por data e UUID estáveis. Evitar duplicar o mesmo atendimento por múltiplas correspondências. Permitir ordenação mais recentes/mais antigos, com desempate estável. Em consulta sem texto, relevância neutra e ordenação cronológica previsível.

# 8\. Etapa 05 — Modal de filtros avançados (imagem 05)

## 8.1. Layout e abertura

Botão `SlidersHorizontal` dentro do input com contador de grupos ativos. Modal centralizado, aproximadamente 760–960 px, responsivo, rolagem interna com cabeçalho e rodapé acessíveis. Título **Filtros avançados**, subtítulo “Refine sua pesquisa no histórico de atendimentos.” Exibir consulta atual, período selecionado e contador. Distribuir grupos em colunas que se adaptem ao espaço; incluir o novo filtro dedicado de descrição, ainda que não esteja desenhado na imagem. Não comprimir os campos para caber na referência.

## 8.2. Filtros estruturados

|Grupo|Opções e comportamento|
|-|-|
|Período|Todo o histórico (padrão), hoje, ontem, últimos 7/30/90 dias, mês atual/anterior, ano atual, personalizado|
|Referência da data|Abertura (padrão) ou finalização|
|Tipo|Todos (padrão), ligações, tickets; valores reais `phone`/`ticket`|
|Status|Todos (padrão), finalizados, em progresso; valores reais `finalized`/`in\_progress`|
|Categorias|Multisseleção pesquisável, chips, categorias atuais e históricas do próprio usuário|
|CNPJ|Campo textual normalizado, modo exato (padrão) ou parcial|
|Razão social|Campo independente, contém (padrão) ou exata, sem distinção de caixa/acentos|
|Descrição do atendimento|Campo independente, contém, frase exata ou todas as palavras|
|Número do ticket|Campo independente, exato (padrão) ou parcial, aceita # e zeros à esquerda|
|Número interno do atendimento|Opcional, igualdade, rótulo distinto de ticket|

Datas personalizadas permitem intervalos fechados ou abertos, com início/fim válidos. Interpretar dias civis no fuso `America/Sao\_Paulo`, limites UTC calculados corretamente, fim exclusivo (dia seguinte) para incluir toda a data final. Se filtrar por finalização, `closedAt` ausente não corresponde a um intervalo temporal; sem intervalo obrigatório, não excluir registros abertos apenas pela seleção neutra de período. Respeitar limites do calendário e não simular “últimos N dias” como N horas fixas quando houver diferença de fuso.

Categorias históricas permanecem pesquisáveis mesmo se removidas do cadastro de categorias. Combinar várias categorias por OR. Obter opções de uma fonte autenticada que não exponha dados de terceiros.

## 8.3. Preferências de pesquisa

* Modo: Inteligente, Frase exata, Todas as palavras, Qualquer palavra; radio buttons ou cards com explicação curta.
* Palavras/frases obrigatórias: input com chips, cada termo exigido nos campos de busca ativos. Aplicar mesmo quando há OR.
* Palavras/frases excluídas: input com chips, negar correspondências normalizadas nos campos ativos. Exclusões estritas sem fuzzy/sinônimos.
* Campos pesquisados: checkboxes Tratativa Final, Descrição, CNPJ, Razão social, Número do ticket, Anotações. Primeiros cinco marcados por padrão; anotações desmarcadas. Selecionar todos e Restaurar seleção padrão. Operadores direcionados e filtros estruturados continuam independentes dos checkboxes. Se houver texto geral e nenhum campo geral selecionado, informar erro; permitir consulta exclusivamente por filtros ou operadores válidos. Termos obrigatórios/excluídos gerais também exigem pelo menos um campo ativo.
* Ordenação: Relevância (padrão), Mais recentes, Mais antigos.

## 8.4. Composição

Combinar grupos por AND; dentro de multisseleções, OR. Exemplo: query `rejeição 225` + CNPJ específico + tipo ligação + categoria Fiscal + todo o histórico: somente registros que satisfaçam todas as restrições. Query principal `certificado digital` e filtro de descrição `emissão de NF-e`: ambos obrigatórios, com modos próprios. Filtro CNPJ funciona mesmo com CNPJ desmarcado nos campos de busca principal. Não excluir por opções neutras ou valores vazios.

## 8.5. Estado e ações

Editar uma cópia dos filtros no modal. **Aplicar filtros** valida, confirma alterações e dispara nova consulta. **Cancelar**/X/Escape fecha sem aplicar. **Limpar filtros** dentro do modal restaura os padrões da cópia sem apagar texto principal; só afeta a busca ao aplicar. Na barra de resultados, Limpar filtros restaura imediatamente os filtros padrão, preservando a consulta principal. Chips individuais removem o respectivo filtro e atualizam imediatamente. Ordenação e período precisam refletir o mesmo estado aplicado.

Contar grupos não neutros, não quantidade de valores dentro de cada grupo. Não contar texto principal, todo o histórico, todos os tipos/status, modo inteligente, relevância ou seleção padrão dos cinco campos. Não mostrar contador enganoso. Alteração de referência temporal sem intervalo não deve simular restrição de data.

## 8.6. Aceitação

Todos os filtros existem, podem ser combinados e cancelados corretamente, funcionam sem texto quando aplicável, suportam pesquisa retroativa, exata/parcial, dados históricos, CNPJ alfanumérico, empresa, descrição, ticket e categorias históricas. Verificar contagem de filtros, chips, validação de datas, ausência de vazamento entre usuários, tema escuro, foco e responsividade.

# 9\. Resultados históricos e navegação

## 9.1. Cabeçalho e layout

Exibir **Resultados da pesquisa**, total de atendimentos encontrados, período, ordenação e ação Encerrar pesquisa. Chips removíveis de filtros ativos e ação Limpar filtros. Manter KPIs diários inalterados. Grade responsiva de três colunas no desktop, duas ou uma conforme espaço. Não misturar listagem diária e histórico sem indicação de contexto.

## 9.2. Card de resultado

* Ícone do tipo, número interno estável (`number`), data/hora reais de abertura e, quando útil, finalização (`closedAt`), status e categoria.
* Razão social, CNPJ, ticket e descrição, quando disponíveis; dar prioridade ao campo que correspondeu à pesquisa.
* Trecho real da tratativa, descrição ou outro campo correspondente, destacando ocorrências. Indicar o campo: Encontrado na tratativa, Encontrado na descrição, Razão social correspondente, CNPJ correspondente, Ticket correspondente, Anotações.
* Botão **Abrir atendimento**; ação de exclusão individual protegida quando oferecida.

Não gerar conteúdo/resumo fictício. Não calcular o número histórico pela posição nos resultados. Manter, se necessário, a numeração diária já existente, deixando claro que o identificador de histórico é outro. Abrir/deletar pelo UUID. Utilizar `openedAt` e `closedAt` reais, não `new Date()` como fallback enganoso para registros antigos.

## 9.3. Trechos e destaques seguros

Extrair trechos do texto real com contexto antes/depois; truncar visualmente sem alterar dados. Retornar intervalos ou segmentos seguros; renderizar com texto React e `<mark>`, não `dangerouslySetInnerHTML`. Destacar também correspondências sem acento e normalizadas, preservando índices ou mapeando-os para o texto original com segurança. Não inserir HTML vindo do banco; Markdown, links e emojis permanecem texto seguro na prévia. Distinguir correspondência aproximada de exata. Se houver múltiplos campos, destacar os mais relevantes sem sobrecarregar o card.

## 9.4. Abrir atendimento e retornar

Obter registro atual autorizado pelo UUID. Não depender apenas do resultado resumido nem do array diário. Finalizado: visualização sem criação de rascunho, autosave ou alteração; em progresso: fluxo de edição existente, respeitando rascunhos e concorrência. Não disparar BrasilAPI para apenas visualizar. Se registro não existir mais, informar e atualizar resultados. Fechar editor retorna à mesma consulta, filtros e rolagem. Não trocar automaticamente data, tipo ou indicadores do dia. Se houver rascunho pendente, preservar e oferecer o fluxo seguro de recuperação; não sobrescrever.

## 9.5. Paginação e estados

24 resultados por carregamento (tamanho padrão); cursor ou equivalente com ordem estável, limite por requisição e acesso a todas as páginas sem limite histórico. Não duplicar registros entre páginas; com dados alterados durante paginação, invalidar/reconsultar quando necessário e documentar a consistência oferecida. Exibir total e botão Carregar mais resultados ou paginação. Não enviar todas as tratativas completas ao cliente por requisição de pesquisa.

Estados: recolhido/inativo, loading inicial (skeleton), carregando mais, sucesso, vazio (orientação e limpar filtros), erro (Tentar novamente preservando consulta), resultado aproximado, sessão expirada. Cancelar solicitações quando usuário muda/fecha a pesquisa ou faz logout; não mostrar resultados de outro usuário. Evitar layout instável e anúncios de acessibilidade excessivos durante digitação.

# 10\. Arquitetura técnica

## 10.1. Frontend

Evitar aumentar desnecessariamente `Attendances.jsx`. Adaptar a estrutura abaixo às convenções reais:

```text
frontend/src/
  features/
    attendances/
      dialogs/
        DeleteAttendanceDialog.jsx
        RecoverAttendanceDialog.jsx
      search/
        AttendanceSearch.jsx
        AttendanceSearchResults.jsx
        SearchFiltersDialog.jsx
        SearchFilterChips.jsx
        SearchResultCard.jsx
        SearchEmptyState.jsx
        SearchResultSkeleton.jsx
        useAttendanceSearch.js
        searchDefaults.js
    kpi/
      KpiSettingCard.jsx
  shared/components/
    ConfirmDialog.jsx
    DialogActions.jsx
  styles/
    tokens.css
    animations.css
  KpiSettings.jsx
```

Evoluir `ConfirmDialog.jsx` existente com variantes default, danger, recovery, warning e success. Aceitar ícone, título, descrição, conteúdo, ações configuráveis, erro, busy, fechamento e foco. Preservar a acessibilidade de `<dialog>` (ou implementação equivalente testada); focus trap, foco inicial seguro, restauração do foco, Escape e semântica correta de ações. Não quebrar usos existentes.

## 10.2. Backend

Separar controller, service, normalização, validação, parser, construção parametrizada de query, ranking e sinônimos, sem abstrações gratuitas:

```text
backend/src/
  controllers/AttendanceSearchController.js
  services/AttendanceSearchService.js
  lib/attendance-search/
    normalize.js
    parseQuery.js
    validateFilters.js
    buildQuery.js
    ranking.js
    synonyms.js
  routers/routes.js
```

## 10.3. API

Proposta: `POST /api/attendances/search`, autenticado e exclusivamente de leitura. POST evita incluir CNPJ, razão social e trechos de atendimento em URLs. Garantir que a rota seja alcançável e não conflite com rotas parametrizadas. Usar `Cache-Control: no-store` para respostas sensíveis. Exemplo de contrato (adaptar nomes de forma consistente e documentada):

```json
{
  "query": "rejeição 225",
  "mode": "smart",
  "fields": \["tratativa", "descricao", "companyName", "cnpj", "ticket"],
  "filters": {
    "period": { "from": null, "to": null, "reference": "openedAt" },
    "types": \[],
    "statuses": \[],
    "categories": \["Fiscal"],
    "cnpj": { "value": "", "match": "exact" },
    "companyName": { "value": "", "match": "contains" },
    "description": { "value": "", "match": "contains" },
    "ticket": { "value": "", "match": "exact" },
    "attendanceNumber": null,
    "requiredTerms": \[],
    "excludedTerms": \[]
  },
  "sort": "relevance",
  "pageSize": 24,
  "cursor": null
}
```

Resposta de exemplo (dados fictícios):

```json
{
  "items": \[
    {
      "id": "uuid-do-atendimento",
      "number": 248,
      "type": "phone",
      "status": "finalized",
      "openedAt": "2026-12-03T17:27:00Z",
      "closedAt": "2026-12-03T17:41:00Z",
      "category": "Fiscal",
      "companyName": "Empresa de exemplo",
      "cnpj": "12345678000190",
      "ticket": "#123456",
      "descricao": "Orientação sobre rejeição 225",
      "matches": \[
        { "field": "tratativa", "matchType": "exact", "snippet": "Orientação sobre a rejeição 225." }
      ]
    }
  ],
  "total": 1,
  "nextCursor": null,
  "hasMore": false
}
```

Utilizar validação explícita, 400 para entradas inválidas, 401/403 conforme autenticação/autorização vigente, erros internos genéricos. Cursor validado e associado ao escopo do usuário/consulta/ordenação; recalcular filtros no servidor. Criar ou reutilizar endpoint autenticado de detalhe por UUID e endpoint ou mecanismo para categorias históricas. Não retornar outros campos sensíveis desnecessariamente. Manter contrato das rotas anteriores para não quebrar o KPI e outros consumidores.

## 10.4. PostgreSQL e indexação

Avaliar `tsvector`, `tsquery`, `websearch\_to\_tsquery` ou parser seguro equivalente, `pg\_trgm`, `unaccent`, GIN e B-tree. Projetar de forma que condições de usuário, data, tipo, status, categoria e identificadores possam ser eficientes. Avaliar índices para CNPJ/ticket/razão social normalizados e pesquisa textual, mas não criar todos indiscriminadamente. Evitar função marcada IMMUTABLE artificialmente para `unaccent`; escolher representação auxiliar materializada mantida por trigger ou estratégia equivalente que seja correta no PostgreSQL 16. Considerar configuração de pesquisa portuguesa e tratamento separado de siglas, códigos e dígitos. Testar limiares de similaridade de palavras e documentos longos.

Se houver materialização de campos de busca, garantir carga histórica, sincronização automática em create/update/finalize/delete e consistência em todas as rotas, inclusive importações quando aplicável. Não modificar textos ou identificadores originais. Documentar como estruturas auxiliares são mantidas e removidas. Medir custo de índices e impacto de escrita, tempo/locks de migration em cópia isolada. Para estratégias de índice concorrente, respeitar as restrições de transações do PostgreSQL e do migrador. Não declarar desempenho sem medições.

# 11\. Segurança, privacidade e concorrência

Toda consulta, contagem, categoria, trecho, ranking, detalhe, exclusão e paginação deve ser limitada pelo `req.userId` autenticado. Nunca aceitar `userId` arbitrário do cliente. Administrador não ganha acesso automático aos atendimentos pessoais de terceiros. Não expor registros sem dono a outros usuários. Usar Prisma/`Prisma.sql` e parâmetros; allowlist de campos/modos/ordenação, escaping de curingas em pesquisas literais, limites razoáveis de query/termos/pageSize/tempo, proteção contra SQL injection e XSS. Proibir `$queryRawUnsafe` com entrada externa, concatenação de SQL e interpolação de operadores não validados. Limites por requisição não podem se tornar limite de histórico pesquisável.

Não registrar em logs CNPJs, nomes, queries, tokens, tratativas, conteúdo de resultados ou dados privados. Evitar cache persistente de consultas e histórico sensível sem autorização; limpar estados ao trocar de usuário. Não adicionar telemetria de terceiros ou enviar dados à IA/BrasilAPI. Usar dados sintéticos em testes e screenshots.

Preservar autosave, revisão, concorrência HTTP 409, autenticação, controle de sessão, isolamento, CodeMirror, histórico de undo/redo, dropdowns/autocomplete, clipboard e texto bruto. Pesquisa é somente leitura; a abertura de registros finalizados não deve escrever. Não ampliar escopo para auditoria geral de segurança ou refatorações não necessárias.

# 12\. Migrations e integridade do PostgreSQL

O banco real possui 20 migrations aplicadas. Preservar todas as migrations anteriores, especialmente:

`20260612120000\_add\_user\_tratativa\_preferences/migration.sql`

SHA-256: `d31654933a777181d2a1f6282a84cf92400196ae8bd9dd62e9b1d5f1b639cfa1`

Não alterar conteúdo, bytes ou quebras LF das migrations aplicadas. Preservar `.gitattributes`, `npm run db:check` e `npm run db:deploy`. Criar novas migrations exclusivamente aditivas para extensões, índices e estruturas auxiliares, se necessárias. Verificar extensão, versão, disponibilidade e permissões no PostgreSQL 16 utilizado pelo Compose. Caso haja bloqueio, comunicar e testar alternativa compatível; não desabilitar silenciosamente funcionalidades.

Validar instalação nova e upgrade de 3.2.1, campos nulos, registros legados, grande volume, CNPJ alfanumérico, caracteres especiais, histórico reconciliado, consistência da busca e integridade de conteúdo. Usar PostgreSQL isolado, dados sintéticos e teste de backup/restauração. Não acessar o banco real nem usar backups reais de clientes. Proibidos reset, `prisma db push --force-reset`, `docker compose down -v`, remoção de volume, exclusão de dados, modificação manual de `\_prisma\_migrations` ou `migrate resolve` sem autorização específica. Não modificar credenciais nem publicar dumps.

Documentar pré-requisitos, verificação, duração/locks medidos, dependências e rollback. Rollback de código não pressupõe desfazer migrations aplicadas; não remover novas estruturas ou restaurar dump sobre banco ativo sem autorização e avaliação de perda de dados posteriores. Priorizar correção aditiva e compatibilidade com a versão anterior quando possível.

# 13\. Acessibilidade e responsividade

Testar navegação Tab/Shift+Tab, Escape, foco inicial e retorno, labels, aria-labelledby/aria-describedby, mensagens de erro, `aria-live` ou `role=status` adequados, estados de loading, contraste e `prefers-reduced-motion`. Não depender de cor para significado. Modais com scroll interno e botões acessíveis em janelas pequenas, sem horizontal overflow. Todos os controles (incluindo chips, clear, steppers, filtros e lupa) funcionam por teclado. Layout desktop 1920x1080 e 1366x768, além de telas menores. Não bloquear fechamento seguro quando não há operação em andamento.

# 14\. Testes obrigatórios e critérios mensuráveis

## 14.1. KPI

* \[ ] Quatro campos editáveis e persistidos por usuário; reload mantém valores.
* \[ ] Limites, inteiros, percentual com vírgula e duas casas decimais, 24h00 e conversão para minutos.
* \[ ] Dirty state, save desabilitado quando adequado, erro preservando valores, Tentar novamente, restauração e cancelamento.
* \[ ] Proteção contra saída acidental; tema claro/escuro; metas históricas sem alteração dos resultados armazenados.

## 14.2. Exclusão

* \[ ] Cancelar/X/Escape sem DELETE; foco seguro.
* \[ ] Exclusão individual correta por UUID e usuário, com tratamento de não encontrado/erro.
* \[ ] Bloqueio de cliques duplicados e atualização somente após confirmação.
* \[ ] Exclusão coletiva confirma quantidade, tipo, data e palavra; transacional/sem falhas parciais silenciosas.
* \[ ] Alterações no escopo após confirmação são tratadas; nenhum registro de outra data/tipo/usuário excluído.
* \[ ] Excluir todos bloqueado em busca histórica; indicadores e pesquisa atualizados após exclusão autorizada.

## 14.3. Recuperação

* \[ ] Ligação e ticket; reload; reautenticação; recuperação posterior; indicador de pendência.
* \[ ] X/Escape preservam o rascunho; descarte exige confirmação; cancelar mantém rascunho.
* \[ ] Descarte não deleta atendimento no servidor; detectar revisão alterada em outra aba.
* \[ ] Preservar UUID, revisão, texto bruto, todos os campos, autosave e sessão; não duplicar registros.
* \[ ] Conflito HTTP 409 preserva rascunho; dados de outro usuário nunca são recuperados.

## 14.4. Deep Search

Criar fixtures com registros em meses/anos distintos, dois ou mais usuários, tipos/status/categorias distintos, campos nulos e textos longos. Usar informações fictícias. Cada cenário deve ter expectativa explícita de inclusão e exclusão.

|Cenário|Resultado esperado|
|-|-|
|Termo apenas na tratativa|Encontrar registro|
|Termo apenas na descrição|Encontrar registro|
|Nome apenas em companyName|Encontrar registro|
|Razão social parcial e sem acentos|Encontrar registros compatíveis|
|Razão social exata|Excluir nomes diferentes|
|CNPJ com/sem máscara|Mesmo documento normalizado|
|CNPJ parcial/raiz|Correspondências esperadas, modo explícito|
|CNPJ alfanumérico e zero inicial|Preservar identificação|
|CNPJ legado incompleto|Localizável sem revalidar cadastro|
|CNPJ quase igual|Não confundir no modo exato|
|Ticket com/sem # e zero inicial|Mesmo identificador correto|
|Ticket parcial e textual|Conforme modo selecionado|
|# isolado|Não tratado como ticket válido|
|Número interno vs ticket|Campos distintos|
|Rejeição 225 vs 2250|Não confundir códigos|
|Siglas e cClassTrib|Precisão dos identificadores|
|Campos nulos/placeholder|Sem erro nem correspondência fictícia|
|Anotações desmarcadas/marcadas|Excluir/incluir na busca geral|
|Frase exata|Sequência dentro do mesmo campo|
|Todas as palavras|Exigir todos os termos|
|Qualquer palavra|Pelo menos um termo|
|Erro de digitação|Aproximação textual, não numérica|
|Termo excluído|Excluir mesmo quando houver OR|
|Termos obrigatórios|Exigir todos, mesmo com OR|
|Sinônimos técnicos|Expansão controlada só no inteligente|
|Operadores cnpj/empresa/ticket/descricao/tratativa/anotacoes/atendimento|Restrição ao campo indicado|
|Aspas incompletas/operador inválido|Erro legível, sem erro interno|
|Categoria histórica removida do cadastro|Encontrar registros antigos|
|Sem período|Pesquisar todo o histórico|
|Período com abertura/finalização e fuso|Limites corretos|
|Somente filtros, query vazia|Consultar histórico filtrado|
|Query vazia sem filtros|Retornar listagem diária|
|CNPJ + descrição + categoria + tipo|Todos os grupos AND|
|CNPJ + razão social|Ambos obrigatórios|
|Multicategorias|OR no grupo|
|Campo desmarcado + filtro específico|Filtro ainda funciona|
|Nenhum campo e texto geral|Validação legível|
|Outro usuário (incluindo administrador)|Sem registros, contagens ou trechos alheios|
|SQL injection e XSS|Sem execução ou HTML perigoso|
|Cancelar modal de filtros|Não aplicar edição pendente|
|Remover chip/limpar filtros|Estado e consulta corretos|
|Contagem de filtros|Apenas grupos não neutros|
|Resposta antiga após consulta recente|Ignorar resposta antiga|
|Paginação e desempate|Sem duplicações em conjunto estável|
|Registro criado/alterado/finalizado/excluído|Refletir no índice e pesquisa|
|Abrir resultado finalizado|Sem autosave, escrita ou novo rascunho|
|Abrir com rascunho pendente|Preservar rascunho e fluxo seguro|
|Retornar à busca|Preservar consulta, filtros e rolagem|
|Encerrar busca|Restaurar data/aba diária|
|KPIs durante pesquisa|Não mudar por filtragem histórica|
|Sessão expirada/troca de usuário|Limpar dados antigos e preservar segurança|

## 14.5. Desempenho

Gerar bases sintéticas com aproximadamente 1.000, 10.000, 50.000 e 100.000 atendimentos, incluindo documentos longos e filtros seletivos/não seletivos. Medir latência de pesquisa, contagem e paginação, consumo de memória, uso de índices, custo de criação/atualização e impacto em escritas. Avaliar `EXPLAIN ANALYZE` em ambiente isolado; usar consultas realistas e registrar hardware, volume, tamanho dos textos e condições dos testes. Meta indicativa: respostas comuns preferencialmente abaixo de 500 ms, sem promessa universal. Reportar medições, p50/p95 quando houver amostra suficiente, gargalos e limitações. Não omitir dados históricos para atingir a meta.

## 14.6. Regressão e infraestrutura

Reexecutar testes de 3.2.0/3.2.1: KPIs históricos, metas individuais, recuperação, CNPJ numérico/alfanumérico, clipboard, undo/redo independente, dropdowns/autocomplete, formatação, texto bruto, autenticação e concorrência. Executar testes unitários, de integração com PostgreSQL isolado, build Vite e lint. Testar frontend e backend Docker e upgrade de banco sintético. Registrar falhas de infraestrutura separadamente, não declarar validação inexistente. Testar Chromium e Firefox, temas claro e escuro, desktop e telas menores; produzir capturas das cinco interfaces e dos estados relevantes (lupa recolhida/expandida, resultados, filtros, erro/loading). Comparar referências, sem expor dados reais.

# 15\. Plano de execução e Git

Verificar `git status`, main, tags, branches e commits já feitos; preservar o que for compatível. Partir da versão apropriada, integrar dependências de modo sequencial, não recomeçar nem duplicar etapas que já estejam válidas. Branch de integração `release/3.3.0`. Organização sugerida (adaptar à branch existente se necessário):

|Ordem|Branch/etapa|Escopo|
|-|-|-|
|00|release/3.3.0|Base, diagnóstico e integração|
|01|feature/3.3.0-design-system|Tokens, animações e modal compartilhado|
|02|feature/3.3.0-kpi-redesign|Imagem 01|
|03|feature/3.3.0-delete-dialog|Imagem 02, exclusão coletiva|
|04|feature/3.3.0-recovery-dialog|Imagem 03|
|05|feature/3.3.0-search-engine|Backend, API, filtros, índices/migrations|
|06|feature/3.3.0-search-interface|Imagem 04, lupa, cards e navegação|
|07|feature/3.3.0-search-filters|Imagem 05, modal, chips e composição|
|08|feature/3.3.0-regression|Testes, segurança, desempenho, visual|
|09|release/3.3.0|Documentação, integração e publicação|

Commits pequenos e coerentes. Integrar branches dependentes sobre base atualizada. Não forçar push, não reescrever histórico, não modificar tags/releases v3.2.0/v3.2.1. Não excluir branches alheias. Se houver código local em andamento, incorporar com segurança e registrar o que já estava concluído e o que foi alterado para atender este documento.

# 16\. Documentação, versionamento e publicação

Atualizar versão visível e manifestos/lockfiles pertinentes para 3.3.0. Atualizar README e CHANGELOG; criar `RELEASE-3.3.0.md` com arquitetura, modos de pesquisa, operadores, filtros, limitações, migrations, backup, rollback, resultados efetivos dos testes, medições, capturas das interfaces e referência aos commits. Não alterar a versão base até a integração de release de forma consistente.

Publicar somente após critérios obrigatórios aprovados e ausência de bloqueios críticos. Se o ambiente impedir um teste indispensável, registrar pendência e não apresentar release como validada integralmente. Após aprovação técnica, integrar à main, publicar commits, criar tag e GitHub Release `v3.3.0`, preservar versões anteriores. Excluir somente branches temporárias desta atualização comprovadamente integradas e sem trabalho exclusivo. Não realizar alterações fora do escopo.

# 17\. Procedimento de atualização local (entrega, não execução)

Ao final fornecer comandos exatos PowerShell para o ambiente Windows `K:\\Projetos\\DeskHub`, Docker Compose e PostgreSQL persistente, considerando a base real 3.2.1 já reconciliada com 20 migrations. Incluir:

1. Verificação Git, commit base, tag e alterações locais.
2. Salvar atendimentos em edição, parar somente frontend/backend se necessário, manter PostgreSQL.
3. Backup novo `pg\_dump -Fc` em arquivo dentro do container, copiar para local seguro fora do Git com nome datado, conferir sucesso/tamanho e `pg\_restore -l`; recomendar teste de restauração isolado. Não sobrescrever backup anterior.
4. Atualização Git com fast-forward ou procedimento explicitamente seguro.
5. `db:check` e `prisma migrate status`; conferir migrations pendentes esperadas e compatibilidade; interromper se divergente.
6. Aplicar exclusivamente migrations novas revisadas via procedimento protegido `db:deploy`, quando necessárias. Não executar migrations antigas novamente.
7. Gerar Prisma Client se necessário, construir/recriar containers da aplicação adequados ao Compose verificado, preservar volume nomeado do PostgreSQL; nunca usar `down -v`.
8. Verificar containers, logs, estado de migrations, versão e funcionalidades. Considerar que `/health` da base pode exigir autenticação; não confundir resposta 401 com backend indisponível.
9. Plano de rollback de código e compatibilidade com novas estruturas, sem perda dos atendimentos gravados após atualização.

Não executar estes comandos no ambiente real; somente fornecer instruções específicas após verificar a implementação efetiva.

# 18\. Relatório final obrigatório

Entregar resumo executivo, escopo concluído por referência visual, arquitetura adotada, lista de arquivos, componentes e migrations, estratégia de indexação/normalização/ranking, funcionamento de cada modo e filtro, segurança e isolamento, testes efetivamente executados com resultados, medições de desempenho, capturas das cinco interfaces, comparação com referências, commits/branches, publicação, procedimento de atualização local e limitações. Separar testes aprovados, falhos e não executados. Não ocultar bloqueios ou declarar resultados sem evidência.

# 19\. Critérios gerais de conclusão e instrução de execução

A versão só está concluída quando:

* \[ ] As cinco interfaces correspondem às referências e aos requisitos funcionais.
* \[ ] Animações, acessibilidade, temas e responsividade estão implementados e testados.
* \[ ] Deep Search funciona no histórico autorizado sem limite temporal obrigatório, com paginação.
* \[ ] Tratativa Final, descrição, CNPJ, razão social e ticket são pesquisados por padrão; anotações são opcionais.
* \[ ] Filtros específicos, operadores, modos, chips, contagem, ranking e ordenação funcionam em conjunto.
* \[ ] Exclusão, recuperação, concorrência, editores e KPIs anteriores não sofrem regressão.
* \[ ] Dados originais e isolamento por usuário são preservados; nenhuma migration anterior foi modificada.
* \[ ] Testes obrigatórios, documentação, procedimento de atualização e rollback estão concluídos.
* \[ ] Publicação v3.3.0 foi realizada somente após aprovação técnica; tags anteriores preservadas.

**Instrução ao Codex:** confira se recebeu este documento até o marcador final. Faça a análise do repositório e do trabalho já iniciado, identifique quais etapas estão completas ou parciais, preserve implementações válidas e prossiga na ordem de dependências indicada. Execute a implementação integral em ambiente isolado com dados sintéticos, os testes e a publicação condicionada aos critérios acima. Não improvise requisitos omitidos na versão parcial anterior, não altere meu banco real, não amplie o escopo sem autorização. Priorize integridade dos dados e estabilidade acima de aparência. Caso alguma etapa não possa ser concluída, documente precisamente o impedimento, evidências e o que resta.

**FIM DA ESPECIFICAÇÃO INTEGRAL — DESKHUB V3.3.0 — SEÇÕES 1 A 19.**

