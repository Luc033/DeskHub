# DeskHub 3.2.0 — relatório de validação

A base foi a main em `2b145bb`. A única diferença para `bc8f51c` era o documento de requisitos. Todos os dados de teste foram sintéticos. Não houve consulta, migração nem implantação em produção.

## Matriz de entrega

| Etapa | Demanda | Situação |
|---|---|---|
| 01 | Histórico de KPIs | Implementada e validada |
| 02 | Metas pessoais | Implementada e validada |
| 03 | Rascunhos e reautenticação | Implementada sem validação completa |
| 04 | CNPJ | Implementada sem validação completa |
| 05 | Descrição com ticket | Implementada e validada |
| 06 | Histórico independente | Implementada sem validação completa |
| 07 | Menus e atalhos | Implementada sem validação completa |
| 08 | Formatação da tratativa | Implementada sem validação completa |
| 09 | Release e regressão | Implementada e validada |

As etapas 01 a 08 passaram pelo build e pelos testes da respectiva etapa antes e depois da integração por avanço direto. Cada branch foi excluída com Git após confirmar a ancestralidade na main. A primeira também foi publicada e removida no remoto. As demais foram locais, com os commits integrados diretamente na main remota. A referência final da etapa 09 é a tag `v3.2.0`.

A contagem é cumulativa. No fim, 11 testes unitários e um cenário integrado com várias verificações de API, banco e interface. O ambiente usou Node 24, Prisma 5.22, PostgreSQL isolado em localhost, Chromium e Firefox ESR. Veja os comandos no [README](README.md).

## 01 — Histórico de KPIs

Branch `fix/kpi-historical-data` · [`bba467d`](https://github.com/Luc033/DeskHub/commit/bba467d) · [`656ecc0`](https://github.com/Luc033/DeskHub/commit/656ecc0)

A subtração ISO devolveu −47 no fim de dezembro de 2025. Março de 2025 tinha seis semanas e o gráfico limitava a cinco. A tela confundia falha HTTP e ausência de resultados. Datas de São Paulo, semanas de segunda a domingo recortadas no mês, feriados locais, taxa ponderada, pausas em minutos e upsert diário sem importar valores globais. O import do AiController foi corrigido para Linux.

**Validação.** 4 testes. De 2015 a 2027, a soma das semanas coincidiu com os dias. Dezembro, janeiro, bissexto, meia-noite, HTTP 503, dados de 2018, duas contas, órfãos e 12 escritas concorrentes. Todos passaram.

**Limites.** O histórico real de produção não foi consultado. A migration de usuários permite registros sem dono, que permanecem sem atribuição.

- Criados — `backend/tests/kpi.test.js`, `frontend/src/lib/kpi.js`, `frontend/src/lib/useDailyKpi.js`, `frontend/tests/kpi.test.js`
- Alterados — `backend/src/controllers/KpiController.js`, `backend/src/routers/routes.js`, `frontend/src/App.jsx`, `frontend/src/Attendances.jsx`, `frontend/src/Kpi.jsx`
- Migrations — nenhum
- Pacotes diretos adicionados — nenhum

## 02 — Metas pessoais

Branch `feat/kpi-settings` · [`002b995`](https://github.com/Luc033/DeskHub/commit/002b995)

As metas estavam fixas no código. Configurações entre Atendimentos e Sistema. GET e PUT autenticados, padrões no servidor, upsert por usuário, validação e gráficos proporcionais.

**Validação.** 5 testes. Um operador salvou metas e recarregou a página. Foram conferidos valores inválidos, isolamento, percentual abaixo de 80, pausa e semana de Natal. Uma linha histórica sobreviveu à migration. Todos passaram.

**Limites.** A meta atual é aplicada ao passado. Não há versionamento temporal nem teste em aparelho físico adicional.

- Criados — `backend/prisma/migrations/20261217000100_user_kpi_settings/migration.sql`, `backend/src/controllers/KpiSettingController.js`, `frontend/src/KpiSettings.jsx`
- Alterados — `backend/prisma/schema.prisma`, `backend/src/routers/routes.js`, `backend/tests/kpi.test.js`, `frontend/src/Attendances.jsx`, `frontend/src/Kpi.jsx`, `frontend/src/Settings.jsx`, `frontend/src/lib/kpi.js`, `frontend/src/lib/useDailyKpi.js`, `frontend/tests/kpi.test.js`
- Migrations — `20261217000100_user_kpi_settings`
- Pacotes diretos adicionados — nenhum

## 03 — Rascunhos e reautenticação

Branch `fix/attendance-draft-recovery` · [`ae686e8`](https://github.com/Luc033/DeskHub/commit/ae686e8)

As chaves eram globais e o debounce podia perder os últimos caracteres. Criação e fechamento disputavam gravações. Envelope v2 por usuário, diálogo nativo, restauração desde o Hub, UUID reutilizado, fila e comparação de revisão e estado do registro. A finalização grava todos os campos de uma vez.

**Validação.** 6 testes. Falha de rede, revisão posterior, sessão expirada, Escape, reenvio, edição de registro alheio ou finalizado e última alteração. Na release o login foi repetido pelo formulário, com ticket antes do debounce e descarte. Todos passaram.

**Limites.** As chaves sem proprietário continuam sem migração automática. Depende do armazenamento do navegador. Nem todas as combinações de interrupção simultânea em várias abas foram simuladas.

- Criados — `frontend/src/lib/attendanceSession.js`, `frontend/src/shared/components/ConfirmDialog.jsx`, `frontend/tests/draft.test.js`
- Alterados — `backend/src/controllers/AttendanceController.js`, `backend/tests/kpi.test.js`, `frontend/src/App.jsx`, `frontend/src/Attendances.jsx`, `frontend/src/contexts/AuthContext.jsx`, `frontend/src/lib/api.js`, `frontend/src/lib/attendanceDraftStorage.js`, `frontend/src/main.jsx`
- Migrations — nenhum
- Pacotes diretos adicionados — nenhum

## 04 — CNPJ

Branch `fix/attendance-cnpj-input` · [`7a374b1`](https://github.com/Luc033/DeskHub/commit/7a374b1)

A conversão truncava o sufixo ao inserir na posição intermediária. Máscara com posições lógicas, edição intermediária, histórico de seleção e cancelamento da consulta antiga.

**Validação.** 7 testes. Exemplos numérico e alfanumérico, deslocamento dos quatro separadores, seleção, Undo e Redo no Chromium e resposta simulada de razão social. Todos passaram.

**Limites.** BrasilAPI real e todos os métodos de composição de teclado não foram exercitados.

- Criados — `frontend/src/CnpjInput.jsx`, `frontend/src/lib/cnpj.js`, `frontend/tests/cnpj.test.js`
- Alterados — `backend/tests/kpi.test.js`, `frontend/src/Attendances.jsx`
- Migrations — nenhum
- Pacotes diretos adicionados — nenhum

## 05 — Descrição com ticket

Branch `feat/attendance-description-copy` · [`ff3f3be`](https://github.com/Luc033/DeskHub/commit/ff3f3be)

A cópia ignorava o identificador e assumia sucesso. Função pura normaliza o prefixo e inclui o ticket real. O clipboard retorna o resultado ao formulário.

**Validação.** 8 testes. Tickets ausentes, espaços, hashtags, emoji, separador exato e leitura da cópia pelo Chromium. Na release o bloqueio do clipboard conservou a tratativa gravada. Todos passaram.

**Limites.** Permissões podem exigir cópia manual.

- Criados — `frontend/src/lib/attendanceClipboard.js`, `frontend/tests/clipboard.test.js`
- Alterados — `backend/tests/kpi.test.js`, `frontend/src/Attendances.jsx`
- Migrations — nenhum
- Pacotes diretos adicionados — nenhum

## 06 — Histórico independente

Branch `feat/attendance-editor-history` · [`7e175d9`](https://github.com/Luc033/DeskHub/commit/7e175d9)

Pilhas de texto registravam cada letra e perdiam a seleção. Histórico do CodeMirror por editor com grupos de palavras, operações isoladas, controles acessíveis e restauração do modelo do tipo atual.

**Validação.** 9 testes. Palavras, colagem, substituição de seleção, invalidação do Redo, limpeza e isolamento entre campos. Todos passaram.

**Limites.** Atalhos específicos de macOS e extensão externa não foram validados em ambiente real.

- Criados — `frontend/src/features/attendances/editor/AttendanceEditor.jsx`, `frontend/src/features/attendances/editor/EditorToolbar.jsx`, `frontend/src/features/attendances/editor/editorCommands.js`, `frontend/tests/history.test.js`
- Alterados — `backend/tests/kpi.test.js`, `frontend/package-lock.json`, `frontend/package.json`, `frontend/src/Attendances.jsx`, `frontend/src/useAutocomplete.js`
- Migrations — nenhum
- Pacotes diretos adicionados — `@codemirror/state`, `@codemirror/view`, `@codemirror/commands`

## 07 — Menus e atalhos

Branch `feat/attendance-dual-editor-shortcuts` · [`85222fd`](https://github.com/Luc033/DeskHub/commit/85222fd)

O destino era fixo na tratativa e a cópia auxiliar movia o foco. Seleção capturada antes da busca, cinco gatilhos comuns, coordenadas do editor e fallback de cópia sem campo temporário.

**Validação.** 10 testes. Oito combinações de menu e dez de autocomplete no Chromium, busca por comando, Enter, Tab, mouse, Undo, Redo e exclusão de contextos indevidos. Todos passaram.

**Limites.** Não foram combinadas todas as posições possíveis de scroll, borda da janela e seleção com cada atalho.

- Criados — `frontend/src/lib/attendanceTriggers.js`, `frontend/tests/triggers.test.js`
- Alterados — `backend/tests/kpi.test.js`, `frontend/src/Attendances.jsx`, `frontend/src/AutocompletePopover.jsx`, `frontend/src/features/attendances/editor/AttendanceEditor.jsx`, `frontend/src/lib/attendanceClipboard.js`, `frontend/src/useAutocomplete.js`
- Migrations — nenhum
- Pacotes diretos adicionados — nenhum

## 08 — Formatação da tratativa

Branch `feat/attendance-live-formatting` · [`150d9f9`](https://github.com/Luc033/DeskHub/commit/150d9f9)

O editor mostrava apenas a sintaxe bruta. Decorações visuais com delimitadores contextuais e popover seguro. Notas continuam em texto puro. Imagens não geram requisições.

**Validação.** 12 testes. Referência integral de 2.016 bytes e cópia parcial no Chromium. Links com parâmetros, edição, remoção, Undo, bloqueio de protocolo inseguro e abertura local em guia sem opener. Edição de links e formatação também no Firefox ESR em modo escuro. Todos passaram.

**Limites.** Não houve comparação com o sistema externo. Código inline tem precedência sobre marcadores internos. Listas ordenadas prevalecem sobre estilos parciais. Sequências ambíguas podem ficar literais. A cópia integral pelo sistema operacional foi verificada apenas no Chromium.

- Criados — `backend/tests/editor.js`, `frontend/src/features/attendances/editor/LinkEditorPopover.jsx`, `frontend/src/features/attendances/editor/formattingDecorations.js`, `frontend/src/features/attendances/editor/formattingParser.js`, `frontend/tests/formatting.test.js`, `frontend/tests/reference.txt`
- Alterados — `backend/tests/kpi.test.js`, `frontend/src/features/attendances/editor/AttendanceEditor.jsx`, `frontend/src/index.css`
- Migrations — nenhum
- Pacotes diretos adicionados — nenhum

## 09 — Release e regressão

Branch `release/3.2.0` · [`010b42b`](https://github.com/Luc033/DeskHub/commit/010b42b) · [`6f5fa52`](https://github.com/Luc033/DeskHub/commit/6f5fa52) · documentação no commit da tag

O nome da tabela na migration de junho impedia a instalação limpa com erro 42P01. O lint original tinha 32 erros e 6 avisos. Cinco respostas de atualização do Hub consultavam por ID sem restringir o dono. Duas migrations compatíveis com a série original, filtro por usuário no retorno, autenticação com identificador obrigatório, correções de lint, versão única no manifesto do frontend e rodapé em Configurações.

**Validação.** 12 testes, build, lint sem avisos, instalação limpa com npm ci, 19 migrations em PostgreSQL e diff de schema vazio. Conferidos banco atualizado, retomada da migration interrompida apenas em banco descartável e isolamento de categorias, mensagens, rotas, links e emojis. Todos passaram.

**Limites.** O Vite avisa sobre o tamanho do bundle. A suíte não cobre integralmente os módulos de NF-e, o deploy Docker ou os serviços externos. Revisar credenciais e artefatos legados versionados antes de implantar.

- Criados — `backend/prisma/migrations/20260611145959_prepare_setting_name/migration.sql`, `backend/prisma/migrations/20260611150001_restore_setting_name/migration.sql`, `frontend/src/contexts/auth.js`, `CHANGELOG.md`, `RELEASE-3.2.0.md`
- Alterados — `backend/package.json`, `backend/src/controllers/AttendanceController.js`, `backend/src/controllers/CategoryController.js`, `backend/src/controllers/EmojiController.js`, `backend/src/controllers/KpiController.js`, `backend/src/controllers/KpiSettingController.js`, `backend/src/controllers/LinkController.js`, `backend/src/controllers/MessageController.js`, `backend/src/controllers/ShortcutController.js`, `backend/src/middlewares/auth.js`, `backend/tests/editor.js`, `backend/tests/kpi.test.js`, `frontend/index.html`, `frontend/package-lock.json`, `frontend/package.json`, `frontend/src/App.jsx`, `frontend/src/Attendances.jsx`, `frontend/src/BatchNfeAnalyzer.jsx`, `frontend/src/Categories.jsx`, `frontend/src/Cep.jsx`, `frontend/src/CnpjInput.jsx`, `frontend/src/Kpi.jsx`, `frontend/src/KpiSettings.jsx`, `frontend/src/Login.jsx`, `frontend/src/Notes.jsx`, `frontend/src/Settings.jsx`, `frontend/src/contexts/AuthContext.jsx`, `frontend/src/features/attendances/editor/AttendanceEditor.jsx`, `frontend/src/features/attendances/editor/EditorToolbar.jsx`, `frontend/src/features/attendances/editor/LinkEditorPopover.jsx`, `frontend/src/features/attendances/editor/editorCommands.js`, `frontend/src/features/attendances/editor/formattingDecorations.js`, `frontend/src/features/attendances/editor/formattingParser.js`, `frontend/src/lib/attendanceClipboard.js`, `frontend/src/lib/attendanceDraftStorage.js`, `frontend/src/lib/attendanceSession.js`, `frontend/src/lib/attendanceTriggers.js`, `frontend/src/lib/cnpj.js`, `frontend/src/lib/kpi.js`, `frontend/src/lib/useDailyKpi.js`, `frontend/src/main.jsx`, `frontend/src/nfe-batch/AnalysisResults.jsx`, `frontend/src/nfe-batch/AnalysisSummary.jsx`, `frontend/src/shared/components/ConfirmDialog.jsx`, `frontend/src/useAutocomplete.js`, `frontend/tests/clipboard.test.js`, `frontend/tests/cnpj.test.js`, `frontend/tests/draft.test.js`, `frontend/tests/formatting.test.js`, `frontend/tests/history.test.js`, `frontend/tests/kpi.test.js`, `frontend/tests/triggers.test.js`, `README.md`
- Migrations — `20260611145959_prepare_setting_name`, `20260611150001_restore_setting_name`
- Pacotes diretos adicionados — nenhum

## Verificações posteriores à publicação

Estas alterações estão na main após a tag original. A matriz acima descreve a validação da tag.

- **02** — Em `fix/kpi-settings-upgrade`, um banco isolado com as 18 migrations anteriores reproduziu P2021. A API passou a identificar estrutura ausente e cliente desatualizado. Após aplicar a migration existente, foram conferidos nova tentativa, salvamento, recarga e isolamento. O banco da instalação do usuário não foi inspecionado. Veja o procedimento Docker no README.
- **03** — Em `fix/attendance-draft-conflict`, duas sessões simuladas partindo da mesma revisão reproduziram a sobrescrita de uma edição. A segunda sessão agora detecta a revisão divergente antes de gravar ou finalizar. O armazenamento local não oferece transações entre abas.
- **04, 06, 07 e 08** — Em `test/attendance-regression`, a suíte integrada passou a verificar colagem e desfazer de CNPJ alfanumérico, Ctrl+Shift+Z, limites da janela nos dez casos de autocomplete e representação de imagens sem carregar a origem. O Firefox também leu uma meta personalizada igual a zero.
- **09** — Build e lint do frontend, 12 testes unitários e um cenário integrado com PostgreSQL, Chromium e Firefox ESR passaram. Permanecem os limites de dispositivos, sistemas externos e ambientes descritos acima. Nenhuma migration ou dependência nova nesta revisão.
