# Homologação local do DeskHub 3.5.1

## Escopo e rastreabilidade

A auditoria inicial encontrou uma árvore limpa. `main`, `origin/main` e `v3.5.0` apontavam para `227cb80877340d1877ffe4c9429bdc6f50018108`. O desenvolvimento ocorreu em `codex/deskhub-3.5.1`. A versão foi aprovada após os testes locais e os ajustes finais de animação.

O diagnóstico da 3.5.0 foi feito por leitura dos fluxos e contratos. Havia uma única escrita diária de indicadores, exclusão do conjunto completo por data e tipo, ação textual no rodapé dos resultados, animação de entrada compartilhada e documentação em toast. A evidência visual registra a candidata. Não há gravação comparativa da base.

## Matriz de aceitação

As referências a testes sem caminho indicam arquivos de `backend/tests`. As imagens de cada tema estão na [galeria](../RELEASE-3.5.1.md). Cada resultado cobre somente os casos descritos na respectiva linha.

| Seções e requisito | Implementação | Teste realizado | Resultado | Evidência | Limitação ou pendência |
|---|---|---|---|---|---|
| 1–2 · Origem, IDs, dados e dependências | Branch local e modelos preservados | Conferência Git, diff do Prisma e teste de SQL | Sem alteração do schema | `migration.test.js` | Sem instalação sobre dados reais |
| 3–4 · Histórico separado das metas | Seção recolhida e formulário próprio | Abrir em KPI, cancelar prévia e salvar metas separadamente | Aprovado | `ui351.test.js`, `kpi.test.js`, [imagem](qa-3.5.1/historico-claro.png) | Homologar com as permissões e metas da instalação |
| 5 · Indicadores e limites | Inteiros, minutos e teto de 24 horas | Zero, 150 minutos, 1440 e 1441, negativos, fração, expoente, estouro e campo estranho | Aprovado | `history351.test.js` | O limite de pausas configurado como meta não restringe o lançamento |
| 6 · Calendário operacional | Datas civis no fuso de São Paulo, 366 dias antes de pular fins de semana | Dia atual, período inclusivo, fim de semana, futuro, inversão, data impossível e excesso | Aprovado | `history351.test.js` | Não simulado relógio do servidor mudando no instante da confirmação |
| 7–8 · Campos independentes e proteção do zero | Preenchimento padrão e substituição explícita | Dias sem linha, zeros existentes, troca só de perdidas com pausa de 24 h | Aprovado | `history351.test.js` | Novas linhas recebem padrões do banco nos campos omitidos |
| 9–10 · Prévia | Diálogo com contagens, totais e comparação por dia | Seis dias úteis com duas perdidas por dia, cancelamento e nova confirmação | Total de 12, zero gravações ao cancelar, seis ao confirmar | [Prévia](qa-3.5.1/previa-escuro.png), `ui351.test.js` | Lista extensa de substituições exige rolagem |
| 11 · Autenticação e transação | Assinatura da consulta, usuário e parâmetros, nova leitura serializável | Troca de usuário, repetição do token e alteração entre prévia e aplicação | Conflito 409 sem criação parcial | `history351.test.js` | Nova revisão obrigatória em conflito |
| 12 · Relatórios e abas | Reconsulta e versão da edição diária | Escrita diária, base ausente obsoleta, cálculo semanal e mensal | Aprovado nos casos citados | `kpi.test.js`, `history351.test.js`, `frontend/tests/kpi.test.js` | Validar duas abas reais durante a virada do dia |
| 13–15 · Cards | Lixeira no topo, identificação, categoria, trecho destacado, datas e abertura | Dois tipos, dois estados, campos ausentes e tela de 390 px e zoom CSS de 125% | Aprovado | [Resultados](qa-3.5.1/resultados-claro.png) | Conferir textos reais muito extensos |
| 16 · Deep Search | Mesmas regras de busca e numeração | Filtros avançados, relevância, sinônimos, paginação, horários, exclusão e abertura | Aprovado | `search.test.js`, `kpi.test.js` | Sem ensaio de carga em base real |
| 17–20 · Seleção e marcação | UUIDs, checkbox nativo estilizado e ação do card | Entrar sem seleção, Espaço, clique, limpar e cancelar | Aprovado | [Seleção](qa-3.5.1/selecao-escuro.png), `ui351.test.js` | Conferir leitor de tela físico |
| 21 · Contexto | Seleção vinculada a consulta, data, aba e revisão | Troca de ordem, fim da busca e página de 24 para 25 itens | Um item permaneceu marcado ao paginar | `ui351.test.js` | Trocas de data e aba usam a mesma guarda, sem teste dedicado de cada combinação |
| 22 · Exclusão individual | Diálogo mantido | Cancelamento, foco, teclado e remoção | Aprovado | `kpi.test.js` | Mantém o contrato individual anterior |
| 23–24 · Resumo e confirmação | Seleção congelada no diálogo e palavra exata | Cancelar preserva seleção, ação desabilitada antes de digitar, dados da empresa ausentes | Aprovado | [Resumo](qa-3.5.1/excluir-claro.png), `ui351.test.js` | Sem clique duplo físico em rede lenta |
| 25 · Lote seletivo | Até 200 IDs e versões, validação de propriedade e bloqueio ordenado | Lista vazia, duplicata, formato, excesso, ID alheio, ausente, alterado e lote misto | Sem remoção parcial e sem alterar KPIs manuais | `history351.test.js` | A versão é transitória e específica do PostgreSQL |
| 25.1–25.2 · Rascunhos e recarga | Verificação local, sinal de edição e nova consulta | Rascunho impede remoção, simulação da perda da resposta após sucesso no Firefox | Lista recarregada, filtros mantidos | `ui351.test.js`, `frontend/tests/draft.test.js` | Sem visibilidade de rascunhos locais de outro dispositivo |
| 26–29 · Novo | Oito partículas em ciclos durante o hover, brilho, impulso de 280 ms | Hover, movimento reduzido e dois cliques seguidos | Um formulário aberto | `ui351.test.js`, [botão](qa-3.5.1/novo-claro.png) | Falta medição de fluidez em equipamento modesto |
| 30–31 · Abertura | Expansão de 65% a 100% em 620 ms e fundo de 200 ms na criação e abertura de cards | Inspeção de quadros, abertura de cards em andamento e finalizados e regressão dos editores | Aprovado nos navegadores testados | [Sequência](qa-3.5.1/novo-escuro.gif), `ui351.test.js` | Sem dispositivo físico de toque |
| 32–33 · Configuração | Três grupos com teclas, progresso, cartões e estado vazio | Cadastro, edição e disposição das colunas | Aprovado com ocupação parcial | [Configuração](qa-3.5.1/configuracoes-claro.png), `description.test.js` | Teste adicional com 0 e 30 posições, inclusive tela de 390 px, aprovado |
| 34 · Ativação | Switch com persistência e retorno de erro | Desativação, falha simulada e nova tentativa | Estado preservado e nova tentativa aprovada | [Interruptores](qa-3.5.1/alternancia-escuro.png), `productivity-ui.test.js` | Sincronização ao reabrir o seletor em outro atendimento |
| 35 · Ajuda | Painel central e comandos compartilhados com tooltips | Abrir, suspender finalização, Escape, X, Entendido e foco | Aprovado em Chromium e Firefox | [Ajuda](qa-3.5.1/ajuda-claro.png) | Sistema operacional pode interceptar atalhos |
| 36 · Seletor | 3 grupos, 30 posições e setas Lucide | Ordem 1 a 9 e 0, indisponíveis, modificadores, teclado, mouse e 390 px | Aprovado | [Seletor](qa-3.5.1/seletor-escuro.png), `frontend/tests/productivity.test.js` | Em telas estreitas há rolagem vertical |
| 37–39 · Arquitetura e regressão | Componentes, hook de seleção e controller separados | Autosave, recuperação, Markdown, hiperlinks, Hub, BrasilAPI simulada, snapshots, cópia, finalizados e Enter | Aprovado | `editor.js`, `intelligence.test.js`, `emoji-ui.test.js`, `cnpj.test.js`, `kpi.test.js` | Sem tráfego externo |
| 40–41 · Preparação | Guia, notas, matriz e evidências | Conferência de links, árvore e histórico | Homologada localmente | [PowerShell](ATUALIZAR-3.5.1.md) | A instalação local usou os contêineres de desenvolvimento existentes |

## Contratos e recuperação

As rotas autenticadas `POST /api/settings/kpi/history/preview` e `POST /api/settings/kpi/history/apply` recebem `from`, `to`, `mode` (`fill` ou `replace`), `skipWeekends` e `values` com `missedCalls` e/ou `pausesMins`. Para um dia, envie a mesma data nos dois extremos. A confirmação exige o `token` da prévia. Os valores novos se aplicam a cada dia inteiro. A data civil não é convertida a partir da meia-noite local. Só o limite de hoje usa o relógio em São Paulo. A escrita diária continua restrita ao dia operacional. Clientes 3.5.1 enviam a base da edição. Clientes antigos sem `base` continuam compatíveis, por isso reabra abas antigas na atualização.

`DELETE /api/attendances/batch` recebe `ids` e `revisions` na mesma ordem. A revisão retornada nas listagens usa `xmin` da versão da linha. Não é um identificador de negócio. As linhas são bloqueadas por ordem de ID e conferidas na mesma transação. Não reenviar cegamente uma operação sem resposta. Reconsultar após mudanças ou restauração de backup.

O rascunho recuperável e a edição em andamento são verificados por usuário na mesma origem do navegador. A edição renova um sinal a cada 30 segundos, com validade de dois minutos. Suspensão da aba, perfis diferentes, outro host ou navegador e dispositivos independentes limitam essa verificação. A API consegue detectar apenas mudanças já persistidas. A exclusão não limpa o rascunho.

## Execução e reprodução

Foram aprovados 34 testes de frontend e 18 de backend e integração, sem testes ignorados. Os dois cenários ampliados também passaram em Chromium e Firefox. A [saída resumida da validação](qa-3.5.1/testes.txt) separa a suíte completa da repetição focal. A suíte completa exercitou o código antes do último ajuste de hover. Depois foram repetidos o build e os dois cenários de `ui351.test.js` com os novos casos. Os cenários repetidos não são somados ao total.

- O Docker usou PostgreSQL 16 temporário sem rede externa, volume de dados em memória e dados sintéticos. A aplicação Express usou rotas reais e o frontend compilado. As credenciais das contas de teste eram descartáveis. O Firefox ESR 140 e as dependências vieram do cache local.
- Na pasta frontend, rode `npm test`, `npm run lint` e `npm run build`. O Vite registrou avisos sobre o tamanho dos pacotes e a idade dos dados do Browserslist. O projeto não oferece lint próprio do backend. Foram feitas verificações de sintaxe com `node --check`.
- No backend, use um PostgreSQL exclusivo de teste em `127.0.0.1`, banco `deskhub_test`, `DATABASE_URL` correspondente e segredos aleatórios. Execute `npx prisma validate`, `npx prisma generate`, `npx prisma migrate deploy` e `npx prisma migrate status` apenas nessa base descartável. As 24 migrations existentes foram aplicadas no ensaio. Não há migration a aplicar na instalação 3.5.0 atualizada.
- No ambiente Linux de teste com dependências locais, defina `CHROME_BIN`, `FIREFOX_BIN`, `DESKHUB_UI_TIMEOUT=30000` e `SHOTS351` apontando para uma pasta de saída vazia. Execute `node --test --test-concurrency=1 tests/*.test.js`. Para repetir a inspeção de layout, execute `node --test tests/ui351.test.js`. Os PNGs vêm do Chromium. Os campos nativos de data obedecem à localidade do navegador. A prévia usa dia/mês/ano.
- Na raiz, `docker compose config -q` e `git diff --check` validam a configuração e os diffs. Os cinco blocos do guia foram analisados pelo parser do PowerShell. Antes da atualização local, o backup foi restaurado em PostgreSQL isolado e as contagens foram conferidas. A instalação preservou o volume original.
- Após o ajuste de animação, `ui351.test.js` passou no Chromium e no Firefox. O teste abriu cards em andamento e finalizados, conferiu o modo de leitura e validou a duração de 620 ms. No Chromium, verificou também a repetição das partículas e a interrupção ao retirar o ponteiro.
- Durante o desenvolvimento foram corrigidos o agrupamento de exports detectado pelo lint, uma colisão no roteador e o envio da tecla de espaço no Firefox. O teste de hover detectou a perda do gradiente em Chromium sem indicação de dispositivo com hover. A correção preserva o gradiente e verifica as oito partículas por estilo computado.

## Histórico e arquivos

- `227cb80` encerrou as notas e o guia da 3.5.0.
- `565b0c1` implementou os cinco módulos e os testes da 3.5.1.
- `84ddf64` corrigiu o gradiente do botão Novo e verificou as partículas.
- Os documentos e as capturas são versionados em separado. Consulte a sequência completa com `git log --oneline v3.5.0..HEAD` e a lista exata com `git diff --name-status v3.5.0 HEAD`.

### Código e testes

- [backend/src/controllers/AttendanceController.js](../backend/src/controllers/AttendanceController.js)
- [backend/src/controllers/KpiController.js](../backend/src/controllers/KpiController.js)
- [backend/src/controllers/KpiHistory.js](../backend/src/controllers/KpiHistory.js)
- [backend/src/lib/attendance-search/query.js](../backend/src/lib/attendance-search/query.js)
- [backend/src/routers/routes.js](../backend/src/routers/routes.js)
- [backend/src/server.js](../backend/src/server.js)
- [backend/tests/history351.test.js](../backend/tests/history351.test.js)
- [backend/tests/kpi.test.js](../backend/tests/kpi.test.js)
- [backend/tests/productivity-ui.test.js](../backend/tests/productivity-ui.test.js)
- [backend/tests/search.test.js](../backend/tests/search.test.js)
- [backend/tests/ui351.test.js](../backend/tests/ui351.test.js)
- [frontend/package-lock.json](../frontend/package-lock.json)
- [frontend/package.json](../frontend/package.json)
- [frontend/src/Attendances.jsx](../frontend/src/Attendances.jsx)
- [frontend/src/Kpi.jsx](../frontend/src/Kpi.jsx)
- [frontend/src/KpiHistory.jsx](../frontend/src/KpiHistory.jsx)
- [frontend/src/KpiSettings.jsx](../frontend/src/KpiSettings.jsx)
- [frontend/src/Settings.jsx](../frontend/src/Settings.jsx)
- [frontend/src/features/attendances/DeleteAttendance.jsx](../frontend/src/features/attendances/DeleteAttendance.jsx)
- [frontend/src/features/attendances/Selection.jsx](../frontend/src/features/attendances/Selection.jsx)
- [frontend/src/features/attendances/description/DescriptionShortcutPicker.jsx](../frontend/src/features/attendances/description/DescriptionShortcutPicker.jsx)
- [frontend/src/features/attendances/description/DescriptionShortcutSettings.jsx](../frontend/src/features/attendances/description/DescriptionShortcutSettings.jsx)
- [frontend/src/features/attendances/description/Keys.jsx](../frontend/src/features/attendances/description/Keys.jsx)
- [frontend/src/features/attendances/description/commands.js](../frontend/src/features/attendances/description/commands.js)
- [frontend/src/features/attendances/description/description.css](../frontend/src/features/attendances/description/description.css)
- [frontend/src/features/attendances/new.css](../frontend/src/features/attendances/new.css)
- [frontend/src/features/attendances/search/AttendanceHistory.jsx](../frontend/src/features/attendances/search/AttendanceHistory.jsx)
- [frontend/src/features/attendances/selection.css](../frontend/src/features/attendances/selection.css)
- [frontend/src/features/attendances/useSelection.jsx](../frontend/src/features/attendances/useSelection.jsx)
- [frontend/src/lib/useDailyKpi.js](../frontend/src/lib/useDailyKpi.js)

### Documentação

- `RELEASE-3.5.1.md`
- `docs/ATUALIZAR-3.5.1.md`
- `docs/HOMOLOGACAO-3.5.1.md`
- `docs/qa-3.5.1/` com capturas PNG, sequências GIF e relatório de execução.
