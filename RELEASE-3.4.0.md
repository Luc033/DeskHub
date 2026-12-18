# DeskHub 3.4.0 • Hub de Emojis Inteligente

Publicação autorizada em 18/12/2026 para o candidato 61b3560 da branch release/3.4.0-hub-emojis. As pendências de validação externa continuam abertas. Base obrigatória v3.3.4 em b586d938fc176eb1e76f57abe4f487b3dc62fe6c. A main em 324de8f acrescenta apenas o documento. O pacote inclui HEAD.txt, commits.txt, arquivos.txt e diff-stat.txt. Tags anteriores preservadas.

O ZIP tem SHA-256 4efe99e72148981f795c05591c29b4e1008e7fa269a7b7252bf7e06bfcd808f5. O Markdown de 444 linhas, 57.307 bytes, 18 seções e marcador final conferido tem SHA-256 bf4320a809865f552daa6d8e9df077bbf8cdc1d054de0572c7686c693591b2a2.

[Contrato, conciliação e biblioteca](docs/EMOJIS-3.4.0.md) · [Procedimento e retorno](docs/ATUALIZAR-3.4.0.md)

## Auditoria por requisito

As referências de testes de servidor ficam em backend/tests, as de cliente em frontend/tests. A coluna de evidência inclui os números das capturas do pacote. Testado significa implementação exercitada no ambiente indicado. Parcial indica a limitação específica.

|Seção e requisito|Estado|Implementação e evidência|
|---|---|---|
|1 e 2. Origem, escopo e preservação|Testado|Git, manifesto, diff de migrations e logs hashes334 e hashes340. Sem novos serviços ou dependências.|
|3. Inventário e envio de command|Testado|App, Attendances, Emojis e scripts/import-data. O teste emoji-ui lê o comando pelo Prisma. Importador antigo revisado sem execução em dados reais.|
|4.1. Uma fonte, padrões virtuais, conta nova|Testado|defaults.json, scripts/emoji-manifest.cjs, catalog.js e emoji.test. São 20 padrões sem seed por usuário.|
|4.2. Conciliação, duplicatas, Unicode, legado|Testado|destination.js, linkAt, emoji.test, emojis.test e fixture de upgrade. Destino literal, IDs distintos e deduplicação só para inserção.|
|4.3. Precedência e conflitos|Testado|EmojiVisual e src/emojis/catalog.js. Duas variantes compartilham aparência. Testes de conflito de revisão e de versão do catálogo.|
|5.1. Novas colunas, índices e órfãos|Testado|prisma/schema.prisma e 20261218000200_emoji_catalog. Backup sintético com três linhas incluindo um proprietário nulo e duplicatas.|
|5.2. Renomear, mudar destino, manter histórico|Testado|emoji-ui compara registro persistido antes/depois em duas abas. Capturas 11-formatado, 12-bruto, 13-historico.|
|5.2. Arquivar, reativar e restaurar|Testado|DELETE lógico, restore e reset. Captura 15 e teste suplementar extra para preservar os campos pessoais.|
|6. CRUD, autorização e acesso cruzado|Testado|EmojiController, routes e middleware existente. HTTP 401, 404, 409, 400 e 422, acesso de outra conta, aliases e POST indevido.|
|6. Validação, segurança e literalidade|Testado|Allowlist, ícone, cor, comando Unicode, SVG, tamanho e espaços. O valor de imagem é interpretado localmente. Links comuns e código protegido seguem o parser original.|
|6. Erros e clipboard|Testado|writeText, captura 14, conflito sem perder valores, falha simulada de catálogo, recuperação e cópia literal. Falha de clipboard coberta no helper compartilhado pelo cenário cadastral.|
|7. Vinte destinos, aliases e fallback|Testado|iconRegistry, defaults e teste de paridade. Todos os valores inseridos por botão e por comando nos dois painéis. Busca de calendário, duas preferências, lixeiras e sair.|
|8.1 e 8.2. Biblioteca, máscaras e tamanho|Testado|47 exportações estáticas, SolidIcon, seleção de cada botão em emoji-ui, 21 widgets incluindo Image no teste editor.js, 16 px e altura de linha. Capturas 01 a 05.|
|8.3. Paleta, HEX e contraste|Parcial|EmojiForm, Symbol e emoji.css. Prévia dupla e aviso de contraste. Capturas 02 e 03. Não há certificação de contraste para todas as combinações HEX e níveis de zoom.|
|9.1. Cards, filtros e estados|Testado|Emojis.jsx, captura 06-hub, 07-hub-escuro e 15. Filtro de arquivados, erro e nova tentativa no teste de tela.|
|9.2. Gestão dos padrões e pessoais|Testado|Emojis.jsx, PanelDialog, emoji.test e emoji-ui. Gestão separada de padrões representados por pessoais pelo filtro Padrões.|
|10.1. Formulário compartilhado|Testado|EmojiForm em App, Attendances e EmojiPicker. Criação pelos três caminhos, edição de legado, campo de comando, código, 47 símbolos e prévia.|
|10.2. Escape, preservação e telas menores|Testado|Foco nativo do diálogo, confirmação de descarte, bloqueio durante envio, conflito, largura 390 e notebook. Capturas 04, 05, 09 e 14. Leitor de tela físico não exercitado.|
|11.1. Botão único|Testado|FormatBar sem controle de imagens, Attendances encaminha somente para tratativaRef. intelligence.test verifica ausência de duplicação e não alteração das notas.|
|11.2. Busca e cadastro no seletor|Testado|EmojiPicker, capturas 08 e 09. Enter, Escape, consulta sem chamadas por tecla e cadastro sem inserção automática.|
|11.3. Cursor, seleção, edição e leitura|Testado|replace, formatCommands, intelligence e emoji-ui. Inserção após seleção e no meio do texto, undo/redo e leitura de finalizado. Captura 12-finalizado.|
|11.3. Invalidação com diálogo aberto|Implementado, validação parcial|Referência, conexão DOM, documento, seleção, draftId e chave da conta. Não foi forçada substituição programática da instância com o diálogo aberto.|
|12. Autocomplete e demais gatilhos|Testado|useAutocomplete, AutocompletePopover, emoji-ui e kpi.test. 40 inserções dos padrões com dois-pontos, emoji pessoal e quatro gatilhos legados. Captura 10.|
|12. Atualização de sessão e abas|Parcial|EmojiProvider, abort, BroadcastChannel e foco. Duas abas da mesma conta testadas e duas identidades HTTP. Troca interativa de contas no mesmo navegador não validada de ponta a ponta. Sem garantia de tempo real entre dispositivos.|
|13.1. Invalidação dinâmica, proteção e fallback|Testado|formattingDecorations, AttendanceEditor, InlineImageWidget. StateEffect, tokens reutilizados, eq com cor e símbolo, desmontagem de roots. Nenhum acesso ao Imgur ou BrasilAPI real no cenário de emojis. Sem perfil prolongado de retenção de memória.|
|13.2. Formatação, documentos e histórico|Testado|editor.js, intelligence, kpi, testes do parser e edição. Atalhos, cabeçalhos, listas, hyperlink, UTF-16, seleção, cópia parcial e integral, recorte, colagem e undo/redo.|
|14. Organização|Testado|features/emojis e backend/src/emojis. Build, lint e verificação do módulo gerado. O seletor antigo saiu do código.|
|15.1. PostgreSQL, backup, isolamento|Testado|Logs upgrade, hashes, pgchecks e extra. A migração não altera Attendance, dh_search, preferências ou snapshots.|
|15.2. Hub e formulário|Testado|emoji-ui e capturas. Seleção de ícones, edição, persistência após reload, erro de validação e sincronização.|
|15.3. Desempenho e rede|Parcial|Medições abaixo. Não há ensaio de carga sustentada, zoom exaustivo ou medição de heap.|
|15.4. Regressão 3.3.4|Parcial|KPI, busca, rascunhos, reautenticação, CNPJ simulado, finalizados, Chromium e Firefox ESR aprovados nas suítes. Extensão instalada, teclado físico ABNT2 e integração com sistema externo exigem homologação.|
|16. Sequência|Testado|Commits por fase. A correção de foco e asserções de autosave antecederam o empacotamento.|
|17.1. Versão, histórico e SQL|Testado|Manifesto frontend e lockfile, rodapé, CHANGELOG e SQL incremental. Sem alteração de versões de dependências.|
|17.2. Atualização local|Parcial|PowerShell 7.4.19 em Linux, análise de sintaxe e 8 cenários da função de histórico com respostas simuladas. Docker Desktop Windows e builds originais pendentes.|
|17.3. Pacote|Testado|Bundle incremental, fonte, lista de mudanças, manifesto de hashes, guia e evidências.|
|18. Cenário final e aprovação|Parcial|Fluxos internos exercitados. Restam os itens manuais abaixo.|

## Execuções e medições

- Linux, Node 24.22.3, Prisma 5.22, PostgreSQL 16 Alpine descartável na porta 55453. Dados fictícios. Antes das mudanças, 30 testes de cliente e 9 de servidor aprovados. Depois, 32 e 12 aprovados, sem testes ignorados. As suítes de servidor incluem testes de navegador. A suíte de duas provas de emoji foi repetida após ampliar as asserções de restauração e concorrência. Não somar repetições.
- Validação do Prisma, geração de cliente, db:check, db:deploy e status executados. Base vazia, upgrade de 22 e restauração isolada de pg_dump -Fc terminaram com 23. Checksums SQL comparados com PostgreSQL. SHA-256 da nova migration 720cbd7ca15b4efa4defc989aedbe472e1f38be1c3c4a7c6d5d02648170254e4.
- As mesmas projeções de users, campos antigos de Emoji, Attendance, CnpjSnapshot, DailyKpi, Message, Link, Shortcut e dh_search produziram 542665c9da29a0825b3a5cea7a0cc48ebbae3e028664dc7a9b094112a6964501 antes e depois. Amostra pequena. O diff exploratório sugeria remover objetos SQL externos ao Prisma. Foi descartado, sem executar esse SQL.
- Na execução conjunta, GET HTTP de 500 pessoais mais 20 padrões em 20,73 ms. Edição de 57.600 unidades UTF-16 em Chromium com mediana de 27 ms e máximo de 229 ms sob concorrência da suíte. Em execução isolada, mediana de 28 ms e máximo de 53 ms. Não são limites de desempenho.
- ESLint e Vite passaram. JavaScript gzip de 564,87 para 571,85 kB. Avisos de bundle acima de 500 kB e Browserslist. A suíte revelou falha de foco no retorno do cadastro e uma asserção dependente da duração do autosave. Corrigidos e verificados. A regressão do seletor antigo foi adaptada à decisão de inserir apenas na Tratativa Final.
- Compose config passou. Builds sequenciais originais bloqueados no backend por HTTP 403 no índice Alpine e no frontend por npm Exit handler never called e ELSPROBLEMS. Em containers Debian descartáveis sem rede com Node 22.24 e dependências locais, Vite passou e as rotas carregaram após prover OpenSSL 3 e credenciais sintéticas. Essa verificação complementar não reproduz o Dockerfile Alpine.

## Roteiro para o responsável

1. Em clone isolado, conferir bundle, histórico e 23 migrations. Usar PostgreSQL de teste e dados fictícios. Repetir builds originais em rede com acesso aos repositórios oficiais.
2. Conferir os cards nos dois temas e em celular. Criar um código de teste, editar em outra aba e comparar prévia, Markdown, atalhos, undo e rascunho. Confirmar troca de conta sem reaproveitamento de dados.
3. Em ambiente de homologação do sistema externo, colar o texto bruto copiado antes e depois de editar a aparência e comparar exatamente. Exercitar duas URLs de preferências, duas lixeiras, sair legado e uma URL pessoal autorizada. Conferir também o teclado ABNT2, zoom e a extensão homologada.
4. Finalizar e reabrir em somente leitura. Revisar dados de CNPJ, histórico, KPIs e leitura de registros antigos. Registrar os resultados antes de liberar a instalação. Não aplicar a atualização no banco real antes dos testes.
